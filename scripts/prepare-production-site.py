#!/usr/bin/env python3
"""Prepare static HTML for consent-first GA4 and complete article JSON-LD.

Runs in the Cloudflare Pages production job immediately before deployment.
The transformation is idempotent and never invents publication dates.
"""
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
CMP_SRC = "https://b.consentlayer.com/cl_live_bi0hhtz2z8iam0s589grmfkp/banner.js"
GA_ID = "G-L4T240RQDK"
CMP_TAG = f'<script src="{CMP_SRC}"></script>'
GA_LOADER = f'<script type="text/plain" data-cl-category="statistics" async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>'
GA_CONFIG = (
    '<script type="text/plain" data-cl-category="statistics">\n'
    'window.dataLayer = window.dataLayer || [];\n'
    'function gtag(){dataLayer.push(arguments);}\n'
    "gtag('js', new Date());\n"
    "gtag('config', '" + GA_ID + "');\n"
    '</script>'
)

excluded = {".git", "node_modules", ".next", ".vercel"}
files = [
    p for p in ROOT.rglob("*.html")
    if not any(part in excluded for part in p.relative_to(ROOT).parts)
]
if not files:
    raise SystemExit("ERROR: no HTML files found; refusing to publish.")

changed = 0
article_schemas = 0
for path in files:
    original = path.read_text(encoding="utf-8")
    content = original
    relative = path.relative_to(ROOT)
    head = re.search(r"<head\b[^>]*>", content, flags=re.I)
    if not head:
        raise SystemExit(f"ERROR: missing <head> in {relative}")

    # CMP must be the first script in <head> so it can block optional tags.
    if CMP_SRC in content:
        content = re.sub(
            r'<script\b[^>]*src=["\']' + re.escape(CMP_SRC) + r'["\'][^>]*></script>',
            "",
            content,
            count=1,
            flags=re.I,
        )
        head = re.search(r"<head\b[^>]*>", content, flags=re.I)
    content = content[:head.end()] + "\n" + CMP_TAG + content[head.end():]

    # Ensure one GA4 loader and one config call per page.
    loader_re = re.compile(
        r'<script\b[^>]*src=["\']https://www\.googletagmanager\.com/gtag/js\?id='
        + re.escape(GA_ID) + r'["\'][^>]*></script>',
        flags=re.I,
    )
    config_re = re.compile(
        r"gtag\(\s*['\"]config['\"]\s*,\s*['\"]"
        + re.escape(GA_ID) + r"['\"]\s*\)",
        flags=re.I,
    )
    loaders = list(loader_re.finditer(content))
    configs = list(config_re.finditer(content))
    if len(loaders) > 1 or len(configs) > 1:
        raise SystemExit(
            f"ERROR: duplicate GA4 loader/config on {relative}: "
            f"loaders={len(loaders)}, configs={len(configs)}"
        )
    if not loaders:
        content = content.replace(CMP_TAG, CMP_TAG + "\n" + GA_LOADER, 1)
    if not configs:
        # Place the config directly after the loader when it is in <head>.
        loader_match = loader_re.search(content)
        if not loader_match:
            raise SystemExit(f"ERROR: GA4 loader insertion failed on {relative}")
        content = content[:loader_match.end()] + "\n" + GA_CONFIG + content[loader_match.end():]

    # Static script tags in downloaded HTML execute before a consent manager can
    # intercept dynamically-created scripts. Mark both the loader and inline
    # config as statistics scripts so ConsentLayer activates them only after opt-in.
    content = loader_re.sub(lambda _: GA_LOADER, content)
    script_tag_re = re.compile(r'(<script\b[^>]*>)([\s\S]*?)(</script>)', flags=re.I)
    def gate_ga_config(match):
        opening, body, closing = match.groups()
        if not config_re.search(body):
            return match.group(0)
        opening = re.sub(r'\s+type=["\'][^"\']*["\']', '', opening, flags=re.I)
        opening = re.sub(r'\s+data-cl-category=["\'][^"\']*["\']', '', opening, flags=re.I)
        opening = opening[:-1] + ' type="text/plain" data-cl-category="statistics">'
        return opening + body + closing
    content = script_tag_re.sub(gate_ga_config, content)

    if len(list(loader_re.finditer(content))) != 1 or len(list(config_re.finditer(content))) != 1:
        raise SystemExit(f"ERROR: GA4 coverage check failed on {relative}")
    loader_tag = loader_re.search(content).group(0)
    config_tag = next((m for m in script_tag_re.finditer(content) if config_re.search(m.group(2))), None)
    if 'type="text/plain"' not in loader_tag or 'data-cl-category="statistics"' not in loader_tag:
        raise SystemExit(f"ERROR: GA4 loader is not consent-gated on {relative}")
    if not config_tag or 'type="text/plain"' not in config_tag.group(1) or 'data-cl-category="statistics"' not in config_tag.group(1):
        raise SystemExit(f"ERROR: GA4 inline config is not consent-gated on {relative}")

    # Complete Article JSON-LD only with facts already present in the page.
    # Article collection hubs (articles/index.html and ur/articles/index.html)
    # correctly use CollectionPage/ItemList schema, not Article schema.
    is_article = (
        relative.parts[0] == "articles"
        and relative.as_posix() != "articles/index.html"
    ) or (
        len(relative.parts) > 1
        and relative.parts[0] == "ur"
        and relative.parts[1] == "articles"
        and relative.as_posix() != "ur/articles/index.html"
    )
    if is_article:
        lang_match = re.search(r"<html\b[^>]*\blang=[\"']([^\"']+)", content, flags=re.I)
        language = "ur" if relative.parts[0] == "ur" else (
            "ur" if lang_match and lang_match.group(1).lower().startswith("ur") else "en"
        )
        og_match = re.search(
            r'<meta\b[^>]*property=["\']og:image["\'][^>]*content=["\']([^"\']+)',
            content,
            flags=re.I,
        )
        if not og_match:
            og_match = re.search(
                r'<meta\b[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:image["\']',
                content,
                flags=re.I,
            )
        # Do not fail the entire production deployment when an article has no
        # Open Graph image. Add schema image only when a real page image exists.
        og_image = og_match.group(1) if og_match else None
        schema_re = re.compile(
            r'(<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>)([\s\S]*?)(</script>)',
            flags=re.I,
        )
        matches = list(schema_re.finditer(content))
        article_found = False
        for match in matches:
            try:
                data = json.loads(match.group(2))
            except json.JSONDecodeError:
                continue
            if isinstance(data, dict) and data.get("@type") in ("Article", "BlogPosting", "NewsArticle"):
                article_found = True
                if data.get("inLanguage") != language:
                    data["inLanguage"] = language
                if not data.get("image") and og_image:
                    data["image"] = og_image
                replacement = match.group(1) + json.dumps(data, ensure_ascii=False) + match.group(3)
                content = content[:match.start()] + replacement + content[match.end():]
                article_schemas += 1
                break
        if not article_found:
            raise SystemExit(f"ERROR: Article JSON-LD missing or invalid on {relative}")

    # Fail closed if the CMP is not the first script element in <head>.
    head_match = re.search(r"<head\b[^>]*>([\s\S]*?)</head>", content, flags=re.I)
    scripts = list(re.finditer(r"<script\b", head_match.group(1), flags=re.I))
    if not scripts or not head_match.group(1)[scripts[0].start():].startswith(CMP_TAG):
        raise SystemExit(f"ERROR: CMP is not first in <head>: {relative}")

    if content != original:
        path.write_text(content, encoding="utf-8")
        changed += 1

print(f"Prepared {len(files)} HTML files; modified {changed}.")
print(f"Verified CMP-first ordering and exactly one GA4 loader/config on all {len(files)} HTML files.")
print(f"Normalized language and available image fields for {article_schemas} article JSON-LD blocks; pages without an OG image were not assigned a fabricated image. No publication dates were fabricated.")
