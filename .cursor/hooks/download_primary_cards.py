"""Download remaining New Year card photos. Triggered by writing _download_primary.trigger."""

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

TRIGGER_SUFFIX = "_download_primary.trigger"
DEST = Path(r"H:\GIT\flora35\flora\public\images\new_year_trees")
LOG = Path(r"H:\GIT\flora35\flora\scripts\download_primary_log.json")
STATUS = Path(r"H:\GIT\flora35\flora\scripts\download_primary_status.txt")

HEADERS = {
    "User-Agent": "Flora35ConiferCards/1.0 (educational map project; polite download)",
    "Accept": "application/json,image/*,*/*",
}

DOWNLOADS = [
    (
        "abies-nephrolepis.jpg",
        [
            "File:Abies nephrolepis.jpg",
            "File:Abies nephrolepis - Bergianska trädgården - Stockholm, Sweden - DSC00518.JPG",
        ],
    ),
    (
        "larix-kamtschatica.jpg",
        ["File:Larix gmelinii Sakhalin.jpg"],
    ),
    (
        "juniperus-dahurica.jpg",
        ["File:Можжевельник на даче Хабаровский край ф1.jpg"],
    ),
    (
        "juniperus-foetidissima.jpg",
        [
            "File:Juniperus foetidissima, Aladağlar Mountains 1.jpg",
            "File:Juniperus foetidissima kz1.jpg",
        ],
    ),
]


def write_status(text):
    STATUS.write_text(text, encoding="utf-8")


def fetch_json(url, retries=5):
    delay = 8
    last_error = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=40) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code in (429, 503) and attempt < retries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise
        except Exception as exc:
            last_error = exc
            if attempt < retries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise last_error


def image_info(titles):
    params = {
        "action": "query",
        "titles": "|".join(titles),
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "iiurlwidth": "1280",
        "format": "json",
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = fetch_json(url)
    pages = data.get("query", {}).get("pages", {})
    normalized = {
        item.get("from"): item.get("to")
        for item in data.get("query", {}).get("normalized", [])
    }
    by_title = {}
    for page in pages.values():
        title = page.get("title")
        info = (page.get("imageinfo") or [None])[0]
        by_title[title] = info
    result = {}
    for title in titles:
        result[title] = by_title.get(title) or by_title.get(normalized.get(title, title))
    return result


def looks_like_jpeg(data):
    return len(data) >= 3 and data[0] == 0xFF and data[1] == 0xD8 and data[2] == 0xFF


def standard_thumb_url(original_url, width):
    parsed = urllib.parse.urlparse(original_url)
    path = parsed.path
    marker = "/wikipedia/commons/"
    if marker not in path:
        return None
    rest = path.split(marker, 1)[1]
    if rest.startswith("thumb/"):
        return None
    filename = rest.rsplit("/", 1)[-1]
    return (
        "https://thumb.wikimedia.org/wikipedia/commons/thumb/"
        + rest
        + f"/{width}px-"
        + filename
    )


def candidate_urls(info):
    urls = []
    thumb = info.get("thumburl") or ""
    original = info.get("url") or ""
    width = info.get("width") or 0
    if "thumb.wikimedia.org" in thumb:
        urls.append(thumb)
    if original:
        if width >= 1280:
            constructed = standard_thumb_url(original, 1280)
        elif width >= 960:
            constructed = standard_thumb_url(original, 960)
        elif width >= 500:
            constructed = standard_thumb_url(original, 500)
        else:
            constructed = None
        if constructed:
            urls.append(constructed)
        urls.append(original)
    if thumb and thumb not in urls:
        urls.append(thumb)
    # unique, keep order
    seen = set()
    ordered = []
    for url in urls:
        if url and url not in seen:
            seen.add(url)
            ordered.append(url)
    return ordered


def download(url, dest):
    delay = 8
    last_error = None
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
                content_type = (resp.headers.get("Content-Type") or "").lower()
            if "text/html" in content_type or data[:15].lower().startswith(b"<!doctype") or data[:6].lower().startswith(b"<html"):
                raise RuntimeError("html response")
            if len(data) < 8000:
                raise RuntimeError(f"too small: {len(data)}")
            if not looks_like_jpeg(data):
                raise RuntimeError("not a jpeg")
            dest.write_bytes(data)
            return len(data)
        except Exception as exc:
            last_error = exc
            if attempt == 4:
                raise
            time.sleep(delay)
            delay *= 2
    raise last_error


def run():
    DEST.mkdir(parents=True, exist_ok=True)
    report = []
    write_status("running")

    titles = []
    for _, file_titles in DOWNLOADS:
        titles.extend(file_titles)
    info_by_title = image_info(titles)
    time.sleep(2)

    for filename, file_titles in DOWNLOADS:
        dest = DEST / filename
        entry = {"file": filename, "kind": "commons"}
        if dest.exists() and dest.stat().st_size >= 8000:
            entry.update({"status": "already-present", "bytes": dest.stat().st_size})
            report.append(entry)
            LOG.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
            continue

        write_status(f"downloading {filename}")
        last_error = None
        saved = False
        for title in file_titles:
            info = info_by_title.get(title)
            entry["title"] = title
            if not info:
                last_error = RuntimeError(f"missing {title}")
                continue
            for url in candidate_urls(info):
                try:
                    size = download(url, dest)
                    entry.update(
                        {
                            "status": "ok",
                            "bytes": size,
                            "width": info.get("thumbwidth") or info.get("width"),
                            "height": info.get("thumbheight") or info.get("height"),
                            "url": url,
                            "title": title,
                        }
                    )
                    saved = True
                    last_error = None
                    break
                except Exception as exc:
                    last_error = exc
                    time.sleep(6)
            if saved:
                break
        if not saved:
            entry["status"] = f"error: {last_error}"
        report.append(entry)
        LOG.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        time.sleep(4)

    ok = sum(1 for item in report if str(item.get("status", "")).startswith(("ok", "already")))
    write_status(f"done {ok}/{len(report)}")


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
    try:
        run()
    except Exception as exc:
        write_status(f"failed: {exc}")
        raise
    sys.stdout.write("{}\n")


if __name__ == "__main__":
    main()
