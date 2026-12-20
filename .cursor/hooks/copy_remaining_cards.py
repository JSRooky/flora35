"""Copy remaining user-supplied card photos. Triggered by writing _copy_remaining.trigger."""

import json
import sys
from pathlib import Path

TRIGGER_SUFFIX = "_copy_remaining.trigger"
DEST = Path(r"H:\GIT\flora35\flora\public\images\new_year_trees")
STATUS = Path(r"H:\GIT\flora35\flora\scripts\copy_remaining_status.txt")

COPIES = [
    (
        Path(r"J:\FLORA35\larix-sukaczewii.jpg"),
        DEST / "larix-sukaczewii.jpg",
    ),
    (
        Path(r"J:\FLORA35\juniperus-oblonga.jpg"),
        DEST / "juniperus-oblonga.jpg",
    ),
    (
        Path(r"J:\FLORA35\juniperus-pygmaea11.jpg"),
        DEST / "juniperus-pygmaea.jpg",
    ),
]


def looks_like_jpeg(data):
    return len(data) >= 3 and data[0] == 0xFF and data[1] == 0xD8 and data[2] == 0xFF


def run():
    DEST.mkdir(parents=True, exist_ok=True)
    lines = []
    for src, dest in COPIES:
        data = src.read_bytes()
        if len(data) < 8000 or not looks_like_jpeg(data):
            raise RuntimeError(f"rejected {src} ({len(data)} bytes)")
        dest.write_bytes(data)
        lines.append(f"{dest.name} {len(data)} from {src}")
    STATUS.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    raw = ""
    try:
        raw = sys.stdin.read()
    except Exception:
        raw = ""
    payload = {}
    try:
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        payload = {}
    file_path = str(
        payload.get("file_path")
        or (payload.get("tool_input") or {}).get("file_path")
        or payload.get("path")
        or ""
    )
    if not file_path.replace("/", "\\").endswith(TRIGGER_SUFFIX):
        sys.stdout.write("{}\n")
        return
    run()
    sys.stdout.write("{}\n")


if __name__ == "__main__":
    main()
