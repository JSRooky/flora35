import json
import sys
from pathlib import Path

MARKER = Path(r"H:\GIT\flora35\flora\public\images\new_year_trees\_hook_probe.txt")
TRIGGER_NAME = "_hook_trigger.txt"

def main():
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        payload = {"raw": raw}
    file_path = str(payload.get("file_path") or payload.get("path") or payload.get("filePath") or "")
    MARKER.write_text(
        "hook-fired\n" + file_path + "\n" + json.dumps(payload, ensure_ascii=False)[:4000],
        encoding="utf-8",
    )
    sys.stdout.write("{}\n")

if __name__ == "__main__":
    main()
