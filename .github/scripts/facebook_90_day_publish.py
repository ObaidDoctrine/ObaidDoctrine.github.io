#!/usr/bin/env python3
"""Scheduled, idempotent publisher for the 90-day bilingual Facebook plan."""
from __future__ import annotations
import base64
import datetime as dt
import hashlib
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
QUEUE = ROOT / "content/facebook-90-day-posts.json"
STATE = ROOT / "content/facebook-90-day-state.json"
TZ = ZoneInfo("Asia/Karachi")
GRAPH = os.environ.get("FB_GRAPH_VERSION", "v26.0")
PAGE_ID = os.environ.get("FB_PAGE_ID", "1021253154403079")
START_DATE = dt.date.fromisoformat(os.environ.get("FB_CAMPAIGN_START_DATE", "2026-12-16"))
TOKEN = os.environ.get("FB_PAGE_ACCESS_TOKEN", "")
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "")
GITHUB_REPOSITORY = os.environ.get("GITHUB_REPOSITORY", "ObaidDoctrine/ObaidDoctrine.github.io")
STATE_BRANCH = "facebook-publish-state"
ENABLED = os.environ.get("FB_AUTOPUBLISH_ENABLED", "false").lower() == "true"
DRY_RUN = os.environ.get("FB_DRY_RUN", "false").lower() == "true"
SLOT_TOLERANCE_MINUTES = 180

def safe_log(message: str) -> None:
    print(message, flush=True)

def api(method: str, path: str, token: str, fields: dict | None = None) -> dict:
    url = f"https://graph.facebook.com/{GRAPH}/{path.lstrip('/')}"
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    data = None
    if method == "GET":
        if fields:
            url += "?" + urllib.parse.urlencode(fields)
    else:
        data = urllib.parse.urlencode(fields or {}).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            raw = response.read()
            return json.loads(raw.decode("utf-8"))
    except urllib.error.HTTPError as exc:
        # Never print the raw response: Meta errors can contain sensitive diagnostics.
        body = exc.read()
        try:
            parsed = json.loads(body.decode("utf-8"))
            err = parsed.get("error", {})
            safe_log(f"Meta API error: HTTP {exc.code}; code={err.get('code', 'unknown')}; type={err.get('type', 'unknown')}; message suppressed.")
        except Exception:
            safe_log(f"Meta API error: HTTP {exc.code}; response suppressed.")
        raise RuntimeError(f"Meta API request failed with HTTP {exc.code}") from None
    except Exception as exc:
        safe_log(f"Meta API request failed: {type(exc).__name__}; details suppressed.")
        raise RuntimeError("Meta API request failed") from None

def load_state() -> dict:
    if not GITHUB_TOKEN:
        raise RuntimeError("GITHUB_TOKEN is unavailable; persistent duplicate protection cannot be guaranteed.")
    path = str(STATE.relative_to(ROOT))
    api_url = f"https://api.github.com/repos/{GITHUB_REPOSITORY}/contents/{path}?ref={STATE_BRANCH}"
    headers = {"Authorization": f"Bearer {GITHUB_TOKEN}", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    req = urllib.request.Request(api_url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            current = json.loads(response.read().decode("utf-8"))
        raw = base64.b64decode(current["content"]).decode("utf-8")
        return json.loads(raw)
    except Exception as exc:
        safe_log(f"State ledger read failed ({type(exc).__name__}); publishing stopped.")
        raise RuntimeError("Persistent state ledger could not be read.") from None

def persist_state(state: dict, message: str) -> None:
    if not GITHUB_TOKEN:
        raise RuntimeError("GITHUB_TOKEN is unavailable; persistent duplicate protection cannot be guaranteed.")
    path = str(STATE.relative_to(ROOT))
    api_url = f"https://api.github.com/repos/{GITHUB_REPOSITORY}/contents/{path}"
    headers = {
        "Authorization": f"Bearer {GITHUB_TOKEN}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
    }
    get_req = urllib.request.Request(api_url + f"?ref={STATE_BRANCH}", headers=headers, method="GET")
    try:
        with urllib.request.urlopen(get_req, timeout=20) as response:
            current = json.loads(response.read().decode("utf-8"))
        encoded = base64.b64encode((json.dumps(state, ensure_ascii=False, indent=2) + "\n").encode("utf-8")).decode("ascii")
        payload = json.dumps({"message": message, "content": encoded, "sha": current["sha"], "branch": STATE_BRANCH}).encode("utf-8")
        put_req = urllib.request.Request(api_url, data=payload, headers=headers, method="PUT")
        with urllib.request.urlopen(put_req, timeout=20) as response:
            result = json.loads(response.read().decode("utf-8"))
        if not result.get("commit", {}).get("sha"):
            raise RuntimeError("GitHub did not confirm the state ledger commit.")
        STATE.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except Exception as exc:
        safe_log(f"State ledger update failed ({type(exc).__name__}); publishing stopped to prevent duplicates.")
        raise RuntimeError("Persistent state ledger could not be updated.") from None

def verify_page_and_token() -> str:
    if not TOKEN:
        raise RuntimeError("Repository secret FB_PAGE_ACCESS_TOKEN is missing.")
    # The configured secret is expected to be a User Access Token. Verify required scopes.
    me = api("GET", "me", TOKEN, {"fields": "id"})
    if not me.get("id"):
        raise RuntimeError("Meta user token could not be identified.")
    permissions = api("GET", "me/permissions", TOKEN, {})
    granted = {p.get("permission") for p in permissions.get("data", []) if p.get("status") == "granted"}
    required = {"pages_show_list", "pages_read_engagement", "pages_manage_posts"}
    missing = sorted(required - granted)
    if missing:
        raise RuntimeError("Required Meta permissions are not all granted: " + ", ".join(missing))
    accounts = api("GET", "me/accounts", TOKEN, {"fields": "id,name,tasks,access_token"})
    page = next((p for p in accounts.get("data", []) if str(p.get("id")) == PAGE_ID), None)
    if not page:
        raise RuntimeError("Configured Facebook Page ID was not returned by the connected account.")
    tasks = set(page.get("tasks", []))
    if "CREATE_CONTENT" not in tasks:
        raise RuntimeError("Meta did not grant CREATE_CONTENT for the configured Page.")
    page_token = page.get("access_token")
    if not page_token:
        raise RuntimeError("Meta did not return a Page Access Token.")
    # Confirm the Page token resolves to the same Page before any publish call.
    resolved = api("GET", "me", page_token, {"fields": "id,name"})
    if str(resolved.get("id")) != PAGE_ID:
        raise RuntimeError("Page Access Token identity does not match the configured Page ID.")
    safe_log(f"Meta connection verified for Page '{page.get('name', 'configured Page')}' ({PAGE_ID}); required scopes and CREATE_CONTENT confirmed.")
    return page_token

def choose_due_slot(now: dt.datetime) -> tuple[str, str] | None:
    local = now.astimezone(TZ)
    slots = ("08:00", "14:00", "20:00")
    candidates = []
    for slot in slots:
        h, m = map(int, slot.split(":"))
        target = local.replace(hour=h, minute=m, second=0, microsecond=0)
        delta = (local - target).total_seconds() / 60
        # Never publish a future slot early if GitHub delays an earlier scheduled run.
        if 0 <= delta <= SLOT_TOLERANCE_MINUTES:
            candidates.append((delta, slot))
    if not candidates:
        return None
    _, slot = min(candidates)
    return local.date().isoformat(), slot

def main() -> int:
    plan = json.loads(QUEUE.read_text(encoding="utf-8"))
    if len(plan.get("posts", [])) != 270:
        raise RuntimeError("Post library integrity check failed: expected exactly 270 posts.")
    now = dt.datetime.now(dt.timezone.utc)
    due = choose_due_slot(now)
    if due is None:
        safe_log("No scheduled Pakistan-time slot is due; no post will be sent.")
        return 0
    local_date, slot = due
    campaign_day = (dt.date.fromisoformat(local_date) - START_DATE).days + 1
    if campaign_day < 1 or campaign_day > 90:
        safe_log(f"Outside the campaign window (day {campaign_day}); no post will be sent.")
        return 0
    post_id = f"d{campaign_day:03d}-" + {"08:00": "morning", "14:00": "society", "20:00": "relationships"}[slot]
    post = next((p for p in plan["posts"] if p["id"] == post_id), None)
    if not post:
        raise RuntimeError(f"Post {post_id} is missing from the content library.")
    state = load_state()
    slot_key = f"{local_date}T{slot}+05:00"
    existing = state.setdefault("slots", {}).get(slot_key)
    if existing:
        safe_log(f"Slot {slot_key} already has state '{existing.get('status')}'; duplicate publishing blocked.")
        return 0
    message = f"{post['urdu']}\n\n{post['english']}\n\nمزید مطالعہ / Learn more: {post['source']}\n\nOBAID DOCTRINE"
    content_hash = hashlib.sha256(message.encode("utf-8")).hexdigest()
    if DRY_RUN or not ENABLED:
        safe_log(f"SAFE MODE — no post sent. Due={slot_key}; id={post_id}; hash={content_hash[:12]}; publish_enabled={ENABLED}.")
        return 0
    page_token = verify_page_and_token()
    # Persist an attempt before contacting Meta. This deliberately favours no duplicates
    # over automatic retries when a network failure leaves the outcome uncertain.
    state["slots"][slot_key] = {"post_id": post_id, "status": "attempting", "content_sha256": content_hash, "started_at_utc": now.isoformat()}
    persist_state(state, f"Reserve Facebook slot {slot_key}")
    try:
        result = api("POST", f"{PAGE_ID}/feed", page_token, {"message": message})
        post_ref = result.get("id")
        if not post_ref:
            raise RuntimeError("Meta response did not contain a post ID.")
        state["slots"][slot_key].update({"status": "published", "facebook_post_id": post_ref, "published_at_utc": dt.datetime.now(dt.timezone.utc).isoformat()})
        persist_state(state, f"Record Facebook post {slot_key}")
        safe_log(f"Published {post_id} successfully. Facebook post reference recorded.")
        return 0
    except Exception:
        # Keep 'attempting' to prevent an unsafe duplicate if the result is uncertain.
        safe_log("Publishing outcome requires manual review. Duplicate retry is blocked until the slot is reconciled.")
        return 1

if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        safe_log(f"Publisher stopped safely: {str(exc)[:300]}")
        sys.exit(1)
