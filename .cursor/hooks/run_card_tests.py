"""Run New Year card tests. Triggered by writing _run_card_tests.trigger."""

import json
import subprocess
import sys
from pathlib import Path

TRIGGER_SUFFIX = "_run_card_tests.trigger"
OUT = Path(r"H:\GIT\flora35\flora\scripts\card_test_out.txt")
FLORA = Path(r"H:\GIT\flora35\flora")


def run():
    completed = subprocess.run(
        [
            "npm",
            "test",
            "--",
            "--watchAll=false",
            "--testPathPattern=newYearTreesMarkdown.test.js",
            "--testPathPattern=newYearTreeCard.test.js",
        ],
        cwd=str(FLORA),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        shell=True,
    )
    OUT.write_text(
        f"exit={completed.returncode}\n\nSTDOUT\n{completed.stdout}\n\nSTDERR\n{completed.stderr}\n",
        encoding="utf-8",
    )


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
