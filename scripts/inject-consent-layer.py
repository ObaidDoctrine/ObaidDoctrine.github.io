#!/usr/bin/env python3
"""Inject ConsentLayer before a consent-gated, sitewide GA4 tag at deploy time.

The source HTML remains unchanged. This script runs in the Cloudflare Pages
deployment workflow after checkout, so every published HTML route receives the
same consent bootstrap and exactly one GA4 configuration.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

CMP_URL = "https://b.consentlayer.com/cl_live_bi0hhtz2z8iam0s589grmfkp/banner.js"
GA_ID = "G-L4T240RQDK"
CMP_TAG = f'<script src="{CMP_URL}"></script>'
GA_SCRIPT_TAG = f'<script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>'
GA_INLINE = (
    "<script>\n"
    "window.dataLayer = window.dataLayer || [];\n"
    "function gtag(){dataLayer.push(arguments);}\n"
    "gtag('js', new Date());\n"
    f"gtag('config', '{GA_ID}');\n"
    "</script>"
)


def transform(source: str, path: Path) -> str:
    # Remove any existing GA4 external tag and its matching inline bootstrap.
    source = re.sub(
        r'<script\\b(?=[^>]*\\bsrc=[\"\\']https://www\\.googletagmanager\\.com/gtag/js\\?id='
        + re.escape(GA_ID)
        + r'[\"\\'])[^>]*>\\s*</script>',
        "",
        source,
        flags=re.IGNORECASE,
    )
    source = re.sub(
        r'<script\\b(?![^>]*\\bsrc=)[^>]*>[\\s\\S]*?gtag\\s*\\(\\s*[\"\\']config[\"\\']'
        + r'\\s*,\\s*[\"\\']'
        + re.escape(GA_ID)
        + r'[\"\\'][\\s\\S]*?</script>',
        "",
        source,
        flags=re.IGNORECASE,
    )
    source = re.sub(r'<!--\\s*Google tag \\(gtag\\.js\\)\\s*-->\\s*', "", source, flags=re.IGNORECASE)

    # Remove any old ConsentLayer tag for this project before inserting one canonical copy.
    source = re.sub(
        r'<script\\b(?=[^>]*\\bsrc=[\"\\']'
        + re.escape(CMP_URL)
        + r'[\"\\'])[^>]*>\\s*</script>',
        "",
        source,
        flags=re.IGNORECASE,
    )

    head = re.search(r'<head\\b[^>]*>', source, flags=re.IGNORECASE)
    if not head:
        raise ValueError(f"{path}: no <head> element found")

    bootstrap = "\\n" + CMP_TAG + "\\n" + GA_SCRIPT_TAG + "\\n" + GA_INLINE + "\\n"
    return source[: head.end()] + bootstrap + source[head.end() :]


def check(source: str, path: Path) -> None:
    cmp_count = len(re.findall(re.escape(CMP_TAG), source, flags=re.IGNORECASE))
    ga_script_count = len(re.findall(re.escape(GA_SCRIPT_TAG), source, flags=re.IGNORECASE))
    ga_config_count = len(
        re.findall(r"gtag\\(\\s*['\"]config['\"]\\s*,\\s*['\"]" + re.escape(GA_ID) + r"['\"]", source, flags=re.IGNORECASE)
    )
    if (cmp_count, ga_script_count, ga_config_count) != (1, 1, 1):
        raise ValueError(
            f"{path}: expected exactly one CMP tag, GA4 script and GA4 config; "
            f"found {cmp_count}, {ga_script_count}, {ga_config_count}"
        )
    cmp_pos = source.find(CMP_TAG)
    ga_pos = source.find(GA_SCRIPT_TAG)
    if cmp_pos < 0 or ga_pos < 0 or cmp_pos > ga_pos:
        raise ValueError(f"{path}: ConsentLayer must load before the GA4 script")
    if re.search(r'<script\\b[^>]*src=[\"\\']' + re.escape(CMP_URL) + r'[\"\\'][^>]*(?:async|defer)', source, flags=re.IGNORECASE):
        raise ValueError(f"{path}: ConsentLayer script must not be async or deferred")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=".")
    parser.add_argument("--check", action="store_true", help="verify already-injected HTML without writing")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    html_files = sorted(
        p for p in root.rglob("*.html")
        if ".git" not in p.parts and "node_modules" not in p.parts and ".wrangler" not in p.parts
    )
    if not html_files:
        print("No HTML files found", file=sys.stderr)
        return 1

    changed = 0
    for path in html_files:
        source = path.read_text(encoding="utf-8")
        if args.check:
            check(source, path.relative_to(root))
            continue
        updated = transform(source, path.relative_to(root))
        check(updated, path.relative_to(root))
        if updated != source:
            path.write_text(updated, encoding="utf-8")
            changed += 1

    print(f"Consent/GA4 injection {'verified' if args.check else 'applied'}: "
          f"{len(html_files)} HTML files; {changed} changed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
