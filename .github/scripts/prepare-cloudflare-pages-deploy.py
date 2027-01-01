from pathlib import Path
import sys

ROOT = Path.cwd()
MAX_BYTES = 25 * 1024 * 1024
OVERSIZED_AUDIO = (
    Path("audio/en/how-habits-form.wav"),
    Path("audio/en/why-people-behave-differently.wav"),
)
SOURCE_SUFFIXES = {".html", ".js", ".css", ".json", ".xml"}

for relative in OVERSIZED_AUDIO:
    wav = ROOT / relative
    if not wav.is_file() or wav.stat().st_size <= MAX_BYTES:
        continue

    mp3 = wav.with_suffix(".mp3")
    if not mp3.is_file() or mp3.stat().st_size == 0 or mp3.stat().st_size > MAX_BYTES:
        sys.exit(f"Cannot omit {relative}: a usable MP3 fallback is missing or exceeds 25 MiB")

    references = []
    for source in ROOT.rglob("*"):
        if not source.is_file() or ".git" in source.parts or source.suffix.lower() not in SOURCE_SUFFIXES:
            continue
        try:
            content = source.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        if relative.as_posix() in content:
            references.append(source.relative_to(ROOT).as_posix())
    if references:
        sys.exit(f"Cannot omit {relative}: direct references found in {', '.join(references)}")

    # This removes only the oversized WAV copy from the ephemeral CI checkout.
    # The original WAV remains unchanged in Git; the website audio player uses MP3.
    wav.unlink()
    print(f"Excluded from deployment payload (source retained in Git): {relative}")

oversized = []
for path in ROOT.rglob("*"):
    if not path.is_file() or ".git" in path.parts:
        continue
    if path.stat().st_size > MAX_BYTES:
        oversized.append((path.relative_to(ROOT).as_posix(), path.stat().st_size))
if oversized:
    details = ", ".join(f"{name} ({size / 1024 / 1024:.2f} MiB)" for name, size in oversized)
    sys.exit(f"Cloudflare Pages payload still contains files above 25 MiB: {details}")

print("PASS: every remaining deployment file is within Cloudflare Pages' 25 MiB per-file limit.")
