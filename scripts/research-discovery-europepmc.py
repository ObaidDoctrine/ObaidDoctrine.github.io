#!/usr/bin/env python3
"""Create a source-linked, non-publishing psychology literature discovery brief."""
from __future__ import annotations
import datetime as dt
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
OUT = Path("research-output")
USER_AGENT = "OBAID-DOCTRINE-Research-Discovery/1.0"
TERMS = (
    'TITLE_ABS:psychology OR TITLE_ABS:"human behavior" OR '
    'TITLE_ABS:"human behaviour" OR TITLE_ABS:relationships OR '
    'TITLE_ABS:"emotional intelligence" OR TITLE_ABS:habits OR '
    'TITLE_ABS:"social behavior" OR TITLE_ABS:"social behaviour"'
)

def request_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25) as response:
                if response.status != 200:
                    raise RuntimeError(f"Europe PMC returned HTTP {response.status}")
                return json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"Europe PMC request failed after retries: {last_error}")

def clean(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()

def main() -> int:
    today = dt.datetime.now(dt.timezone.utc).date()
    start = today - dt.timedelta(days=30)
    query = f"({TERMS}) AND FIRST_PDATE:[{start.isoformat()} TO {today.isoformat()}]"
    params = urllib.parse.urlencode({
        "query": query, "format": "json", "pageSize": 50,
        "resultType": "core", "sort": "FIRST_PDATE_D desc",
    })
    payload = request_json(f"{API}?{params}")
    result_list = payload.get("resultList", {})
    records = []
    for item in result_list.get("result", []) or []:
        doi = clean(item.get("doi"))
        pmid = clean(item.get("pmid"))
        pmcid = clean(item.get("pmcid"))
        record = {
            "title": clean(item.get("title")),
            "authors": clean(item.get("authorString")),
            "journal": clean(item.get("journalTitle")),
            "publication_year": clean(item.get("pubYear")),
            "first_publication_date": clean(item.get("firstPublicationDate")),
            "doi": doi, "pmid": pmid, "pmcid": pmcid,
            "abstract": clean(item.get("abstractText")),
            "source": "Europe PMC",
            "source_url": (
                f"https://doi.org/{doi}" if doi else
                f"https://europepmc.org/article/MED/{pmid}" if pmid else
                f"https://europepmc.org/article/PMC/{pmcid}" if pmcid else
                "https://europepmc.org/"
            ),
        }
        if record["title"]:
            records.append(record)

    OUT.mkdir(parents=True, exist_ok=True)
    generated = dt.datetime.now(dt.timezone.utc).isoformat()
    payload_out = {
        "generated_at_utc": generated,
        "date_range": {"from": start.isoformat(), "to": today.isoformat()},
        "source": "Europe PMC REST API",
        "query": query,
        "returned_count": len(records),
        "total_hits_reported_by_source": result_list.get("hitCount"),
        "records": records,
        "limitations": [
            "Discovery is not a systematic review or quality assessment.",
            "Metadata and abstracts are source-provided.",
            "No causal conclusions or sample-size claims are inferred.",
            "Human editorial review and independent source verification are required.",
        ],
    }
    (OUT / "europepmc-discovery.json").write_text(
        json.dumps(payload_out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    lines = [
        "# OBAID DOCTRINE — Psychology Research Discovery", "",
        f"- Generated (UTC): {generated}",
        f"- Date range: {start.isoformat()} to {today.isoformat()}",
        "- Source: https://europepmc.org/",
        f"- Records returned: {len(records)}", "",
        "> Discovery index only. Not a systematic review, evidence grade, clinical guidance, or approved website copy. Verify each source and obtain editorial approval before publication.", "",
    ]
    for index, item in enumerate(records, 1):
        lines += [
            f"## {index}. {item['title']}", "",
            f"- Authors: {item['authors'] or 'Not supplied'}",
            f"- Journal: {item['journal'] or 'Not supplied'}",
            f"- Publication date: {item['first_publication_date'] or item['publication_year'] or 'Not supplied'}",
            f"- DOI: {item['doi'] or 'Not supplied'}",
            f"- PMID: {item['pmid'] or 'Not supplied'}",
            f"- Source record: {item['source_url']}", "",
        ]
        if item["abstract"]:
            lines += ["**Abstract supplied by source**", "", item["abstract"][:5000], ""]
        else:
            lines += ["Abstract not supplied in the returned record.", ""]
    lines += [
        "## Editorial safeguards", "",
        "- Verify DOI and publication details before citation.",
        "- Read the full paper where available; do not rely on an abstract alone.",
        "- Record study design, population, limitations, and conflicts of interest.",
        "- Distinguish association from causation.",
        "- Do not convert preliminary findings into universal claims.",
        "- This workflow never publishes an article or changes the website.", "",
    ]
    (OUT / "europepmc-discovery.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Europe PMC discovery complete: {len(records)} records")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
