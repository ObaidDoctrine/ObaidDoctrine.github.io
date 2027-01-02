#!/usr/bin/env python3
"""Verify the generated Pagefind bundle contains independent English and Urdu indexes."""
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
bundle = root / "pagefind"
entry = bundle / "pagefind-entry.json"
if not (bundle / "pagefind.js").is_file():
    raise SystemExit("FAIL: Pagefind browser API is missing.")
if not entry.is_file():
    raise SystemExit("FAIL: Pagefind entry manifest is missing.")

try:
    manifest = json.loads(entry.read_text(encoding="utf-8"))
except (OSError, json.JSONDecodeError) as exc:
    raise SystemExit(f"FAIL: Pagefind entry manifest is unreadable: {exc}")

languages = manifest.get("languages")
if not isinstance(languages, dict):
    raise SystemExit("FAIL: Pagefind manifest has no language indexes.")

missing = {"en", "ur"} - set(languages)
if missing:
    raise SystemExit("FAIL: Missing language indexes: " + ", ".join(sorted(missing)))

index_dir = bundle / "index"
if not index_dir.is_dir():
    raise SystemExit("FAIL: Pagefind index directory is missing.")
for language in ("en", "ur"):
    chunks = list(index_dir.glob(language + "_*.pf_index"))
    if not chunks:
        raise SystemExit(f"FAIL: No {language} index chunks were generated.")

for relative in ("articles/index.html", "ur/articles/index.html"):
    page = (root / relative).read_text(encoding="utf-8")
    if "/assets/article-search.js" not in page:
        raise SystemExit(f"FAIL: Pagefind search client is not connected on {relative}.")

print("PASS: Pagefind bundle and independent English/Urdu indexes are present.")
