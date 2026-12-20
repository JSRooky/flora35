import json
from pathlib import Path

files = {
    "larix-cajanderi": Path(r"C:\Users\ivart\.grok\agent-host-daemon\projects\H-GIT-flora35\agent-tools\08a58b19-db0d-46c9-b4b7-f8cd054ee57c.txt"),
    "juniperus-oblonga": Path(r"C:\Users\ivart\.grok\agent-host-daemon\projects\H-GIT-flora35\agent-tools\81efe35c-6577-4ead-83f9-173757e0e9fd.txt"),
    "larix-olgensis": Path(r"C:\Users\ivart\.grok\agent-host-daemon\projects\H-GIT-flora35\agent-tools\eec438c5-c82a-4461-9cc3-a683721c33e6.txt"),
}
out = []
for slug, path in files.items():
    data = json.loads(path.read_text(encoding="utf-8"))
    out.append(f"== {slug} total={data.get('total_results')} ==")
    for obs in data.get("results", []):
        taxon = (obs.get("taxon") or {}).get("name")
        place = obs.get("place_guess")
        for photo in obs.get("photos") or []:
            url = photo.get("url", "").replace("square", "large")
            out.append(
                f"{obs.get('id')}\t{taxon}\t{photo.get('license_code')}\t{place}\t{url}\t{photo.get('attribution')}"
            )
Path(r"H:\GIT\flora35\flora\scripts\inat_summary.txt").write_text("\n".join(out), encoding="utf-8")
