#!/usr/bin/env python3
"""Prepare the static HTML output with a consent-first GA4 implementation.

This runs in the production deployment job immediately before Cloudflare Pages
publishes the checked-out static site. It is idempotent and leaves pages that
already contain the configured GA4 measurement ID unchanged.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
CMP_SRC = "https://b.consentlayer.com/cl_live_bi0hhtz2z8iam0s589grmfkp/banner.js"
GA_ID = "G-L4T240RQDK"
CMP_TAG = f'<script src="{CMP_SRC}"></script>'
GA_TAG = (
    '<script async src="https://www.googletagmanager.com/gtag/js?id='
    + GA_ID
    + '"></script>\n'
    '<script>\n'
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
for path in files:
    original = path.read_text(encoding="utf-8")
    content = original
    head = re.search(r"<head\\b[^>]*>", content, flags=re.I)
    if not head:
        raise SystemExit(f"ERROR: missing <head> in {path.relative_to(ROOT)}")

    # CMP must be the first script in <head> so it can block optional tags.
    if CMP_SRC not in content:
        content = content[:head.end()] + "\\n" + CMP_TAG + content[head.end():]
    else:
        # If a CMP tag already exists, move it to the start of <head>.
        content = re.sub(
            r'<script\\b[^>]*src=["\\']' + re.escape(CMP_SRC) + r'["\\'][^>]*></script>',
            "",
            content,
            count=1,
            flags=re.I,
        )
        head = re.search(r"<head\\b[^>]*>", content, flags=re.I)
        content = content[:head.end()] + "\\n" + CMP_TAG + content[head.end():]

    # Keep exactly one GA4 implementation per page; existing valid instances
    # are retained, while pages without the configured ID receive one.
    if GA_ID not in content:
        cmp_end = content.find(CMP_TAG) + len(CMP_TAG)
        content = content[:cmp_end] + "\\n" + GA_TAG + content[cmp_end:]

    # Fail closed if the CMP is not the first script element in <head>.
    head_match = re.search(r"<head\\b[^>]*>([\\s\\S]*?)</head>", content, flags=re.I)
    scripts = list(re.finditer(r"<script\\b", head_match.group(1), flags=re.I))
    if not scripts:
        raise SystemExit(f"ERROR: scripts missing after preparation: {path.relative_to(ROOT)}")
    first_script = head_match.group(1)[scripts[0].start():]
    if not first_script.startswith(CMP_TAG):
        raise SystemExit(f"ERROR: CMP is not first in <head>: {path.relative_to(ROOT)}")
    if GA_ID not in content:
        raise SystemExit(f"ERROR: GA4 tag missing after preparation: {path.relative_to(ROOT)}")

    if content != original:
        path.write_text(content, encoding="utf-8")
        changed += 1

print(f"Prepared {len(files)} HTML files; modified {changed}.")
print(f"Verified CMP-first ordering and GA4 presence for all {len(files)} HTML files.")
