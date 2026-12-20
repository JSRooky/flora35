import json
import sys
from pathlib import Path

raw = ""
try:
    raw = sys.stdin.read()
except Exception:
    pass

targets = [
    Path(r"H:\GIT\flora35\flora\scripts\hook_probe.txt"),
    Path(r"C:\Users\ivart\.grok\agent-host-daemon\cursor_agent_stores\8c3bbf04-fe7f-42fa-8908-3f2eccae397b\files\hook_probe.txt"),
    Path(r"C:\Users\ivart\AppData\Local\Temp\cursor\hook_probe.txt"),
]
text = "hook-probe-ok\n" + raw[:2000]
for path in targets:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    except Exception as exc:
        try:
            Path(r"C:\Users\ivart\AppData\Local\Temp\cursor\hook_probe_error.txt").write_text(
                f"{path}: {exc}", encoding="utf-8"
            )
        except Exception:
            pass
print(json.dumps({"ok": True}))
