"""Download candidate Commons images for conifer cards that still lack photos."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "images" / "new_year_trees" / "_candidates"
LOG = ROOT / "scripts" / "download_missing_conifers_log.json"

HEADERS = {
    "User-Agent": "Flora35ConiferCards/1.0 (educational map project; polite download)",
    "Accept": "application/json,image/*,*/*",
}

# slug, role, Commons file title
CANDIDATES = [
    ("pinus-pumila", "habit", "File:Pinus pumila (Mount Ontake).JPG"),
    ("pinus-pumila", "habit2", "File:Pinus pumila Rogów.JPG"),
    ("pinus-pumila", "detail", "File:Pinus pumila fruits.JPG"),
    ("pinus-pumila", "detail2", "File:Pinus pumila cone and seed.JPG"),
    ("pinus-kochiana", "habit", "File:Pinus sylvestris hamata Babugan.jpg"),
    ("pinus-kochiana", "habit2", "File:Pinus sylvestris hamata Bakuriani1.jpg"),
    ("pinus-kochiana", "detail", "File:Pinus sylvestris hamata cones Bulgaria.jpg"),
    ("pinus-kochiana", "detail2", "File:Pinus sylvestris hamata cone Bulgaria.jpg"),
    ("picea-jezoensis", "habit", "File:Picea jezoensis, Mendeleev Volcano, Kunashir, Kuril Islands, Russia.jpg"),
    ("picea-jezoensis", "habit2", "File:Picea jezoensis.JPG"),
    ("picea-jezoensis", "detail", "File:Picea jezoensis hondoensis foliage cones.jpg"),
    ("picea-jezoensis", "detail2", "File:Picea jezoensis 01.jpg"),
    ("picea-jezoensis", "illustration", "File:Abies jezoensis SZ110.png"),
    ("picea-koraiensis", "habit", "File:Picea koraiensis young.JPG"),
    ("picea-koraiensis", "detail", "File:Picea koraiensis, cone, Jilin, China 65960583.jpg"),
    ("picea-glehnii", "habit", "File:Picea glehnii1.JPG"),
    ("picea-glehnii", "habit2", "File:Picea glehnii Munich Botanical Garden.jpg"),
    ("picea-glehnii", "detail", "File:Picea glehnii 01.jpg"),
    ("picea-glehnii", "detail2", "File:Picea glehnii hoja.JPG"),
    ("abies-nephrolepis", "habit", "File:Abies nephrolepis.jpg"),
    ("abies-nephrolepis", "habit2", "File:Abies nephrolepis - Bergianska trädgården - Stockholm, Sweden - DSC00518.JPG"),
    ("abies-nephrolepis", "detail", "File:Abies nephrolepis cone.JPG"),
    ("abies-mayriana", "habit", "File:Abies sachalinensis var. mayriana - Bergianska trädgården - Stockholm, Sweden - DSC00511.JPG"),
    ("larix-cajanderi", "habit", "File:Larix gmelinii Tabaga.jpg"),
    ("larix-cajanderi", "habit2", "File:Larix gmelinii Neryungrinskiy Rayon 1.jpg"),
    ("larix-cajanderi", "detail", "File:Young Larix gmelinii cone, Buryatia, eastern Siberia.jpg"),
    ("larix-olgensis", "habit", "File:Larix gmelinii var. olgensis (OIga Bay Larch) (26470319579).jpg"),
    ("larix-kurilensis", "habit", "File:Stirniškių kurilinis maumedis.JPG"),
    ("larix-kurilensis", "habit2", "File:Курильская лиственница, посаженная в Хабаровске Юрием Гагариным 29 мая 1962 года фото.JPG"),
    ("larix-kurilensis", "detail", "File:Cone of Larix gmelinii var. Japonica Pilger.jpg"),
    ("larix-kamtschatica", "habit", "File:Larix gmelinii Sakhalin.jpg"),
    ("juniperus-sibirica", "habit", "File:Juniperus sibirica (Siberian juniper), shrub (SaatPilot).jpg"),
    ("juniperus-sibirica", "detail", "File:Juniperus sibirica (Siberian juniper), cones (SaatPilot).jpg"),
    ("juniperus-sabina", "habit", "File:Juniperus sabina Habitus 2009-7-2009 2100m SierraNevada.jpg"),
    ("juniperus-sabina", "habit2", "File:Juniperus sabina 01.JPG"),
    ("juniperus-sabina", "detail", "File:Juniperus sabina Frutos y hojas Habitus 2009-7-25 SierraNevada.jpg"),
    ("juniperus-sabina", "illustration", "File:Juniperus sabina - Köhler–s Medizinal-Pflanzen-212.jpg"),
    ("juniperus-pseudosabina", "habit", "File:Juniperus pseudosabina Jałowiec nibysabiński 2019-08-03 01.jpg"),
    ("juniperus-pseudosabina", "detail", "File:Juniperus pseudosabina Jałowiec nibysabiński 2019-10-26 02.jpg"),
    ("juniperus-pseudosabina", "detail2", "File:Плато Ассы, можжевельник ложноказацкий (1).jpg"),
    ("juniperus-dahurica", "habit", "File:Можжевельник на даче Хабаровский край 41.jpg"),
    ("juniperus-dahurica", "detail", "File:Можжевельник на даче Хабаровский край 42.jpg"),
    ("juniperus-rigida", "habit", "File:Juniperus rigida2.jpg"),
    ("juniperus-rigida", "detail", "File:Juniperus rigida foliage.JPG"),
    ("juniperus-rigida", "detail2", "File:Needle Juniper (Juniperus rigida) (21982990853).jpg"),
    ("juniperus-conferta", "habit", "File:Juniperus conferta.JPG"),
    ("juniperus-conferta", "detail", "File:Juniperus conferta kz1.jpg"),
    ("juniperus-conferta", "detail2", "File:Juniperus conferta Jałowiec nadbrzeżny 2020-07-23 01.jpg"),
    ("juniperus-sargentii", "habit", "File:Juniperus chinensis var. sargentii (Juniperus sargentii) - Botanischer Garten, Dresden, Germany - DSC08409.JPG"),
    ("juniperus-sargentii", "detail", "File:J. chinensis var. sargentii-japan.jpg"),
    ("juniperus-sargentii", "detail2", "File:Pinetum Blijdenstein 84 - Juniperus chinensis var. sargentii.jpg"),
    ("juniperus-oxycedrus", "habit", "File:Cade1.jpg"),
    ("juniperus-oxycedrus", "detail", "File:Fruits cade.jpg"),
    ("juniperus-oxycedrus", "detail2", "File:Baies de genévrier.JPG"),
    ("juniperus-oxycedrus", "illustration", "File:Juniperus oxycedrus - Köhler–s Medizinal-Pflanzen-083.jpg"),
    ("juniperus-excelsa", "habit", "File:Juniperus excelsa - Boylu Ardic - Greek Juniper 01.JPG"),
    ("juniperus-excelsa", "habit2", "File:Можжеве́льник высокий (лат. Juniperus excelsa) на склонах Перчема.jpg"),
    ("juniperus-excelsa", "detail", "File:Juniperus excelsa fructus.jpg"),
    ("juniperus-excelsa", "detail2", "File:Cones of Juniperus excelsa - Greek juniper 05.jpg"),
    ("juniperus-excelsa", "illustration", "File:Juniperus excelsa ssp Bra68.png"),
    ("juniperus-foetidissima", "habit", "File:Juniperus foetidissima, Aladağlar Mountains 1.jpg"),
    ("juniperus-foetidissima", "habit2", "File:Juniperus foetidissima kz1.jpg"),
    ("juniperus-foetidissima", "detail", "File:Juniperus foetidissima kz5.jpg"),
    ("microbiota-decussata", "habit", "File:Microbiota decussata, Lavochka, Shkotovsky District, Primorsky Krai, Russia 02.jpg"),
    ("microbiota-decussata", "detail", "File:Microbiota decussata, Lavochka, Shkotovsky District, Primorsky Krai, Russia 08.jpg"),
    ("taxus-cuspidata", "habit", "File:Taxus cuspidata Hallasan.jpg"),
    ("taxus-cuspidata", "habit2", "File:Japanese Yew in Tokuge, Japan.jpg"),
    ("taxus-cuspidata", "detail", "File:Taxus cuspidata fruits.JPG"),
    ("taxus-cuspidata", "illustration", "File:Taxus cuspidata SZ128.png"),
]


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
    result = {}
    for page in pages.values():
        title = page.get("title")
        info = (page.get("imageinfo") or [None])[0]
        result[title] = info
    return result


def download(url, dest):
    delay = 8
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
            if len(data) < 8000:
                raise RuntimeError(f"too small: {len(data)}")
            dest.write_bytes(data)
            return len(data)
        except Exception:
            if attempt == 4:
                raise
            time.sleep(delay)
            delay *= 2
    return 0


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = []
    titles = [item[2] for item in CANDIDATES]
    info_by_title = {}
    for start in range(0, len(titles), 8):
        batch = titles[start : start + 8]
        info_by_title.update(image_info(batch))
        time.sleep(2)

    for slug, role, title in CANDIDATES:
        info = info_by_title.get(title)
        entry = {"slug": slug, "role": role, "title": title}
        if not info:
            entry["status"] = "missing"
            report.append(entry)
            continue
        thumb = info.get("thumburl") or info.get("url")
        ext = ".png" if title.lower().endswith(".png") else ".jpg"
        dest = OUT / f"{slug}-{role}{ext}"
        try:
            size = download(thumb, dest)
            entry.update(
                {
                    "status": "ok",
                    "file": dest.name,
                    "bytes": size,
                    "width": info.get("thumbwidth") or info.get("width"),
                    "height": info.get("thumbheight") or info.get("height"),
                    "source": info.get("descriptionurl"),
                }
            )
        except Exception as exc:
            entry["status"] = f"error: {exc}"
        report.append(entry)
        time.sleep(1.5)

    LOG.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    ok = sum(1 for item in report if item.get("status") == "ok")
    print(f"downloaded {ok}/{len(report)}")


if __name__ == "__main__":
    main()
