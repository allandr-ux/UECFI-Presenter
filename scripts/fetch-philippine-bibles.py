#!/usr/bin/env python3
"""
Fetches all downloadable Philippine Bibles in USFX XML format from eBible.org,
extracts each *_usfx.xml into a single folder, injects <title>, <language>,
<abbreviation>, and <copyright>, and saves with clean filenames.
"""

import argparse
import csv
import io
import os
import re
import urllib.error
import urllib.request
import zipfile
from xml.sax.saxutils import escape

CATALOG_URL = "https://ebible.org/Scriptures/translations.csv"
DOWNLOAD_PAGE_URL = "https://ebible.org/download.php"
DEFAULT_OUT_DIR = os.path.join(os.getcwd(), "philippine-bibles")
USER_AGENT = "UECFI-Presenter-Bible-Fetcher/1.0"


def safe_filename(text: str) -> str:
    cleaned = re.sub(r'[\\/:*?"<>|]+', "-", text or "").strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned[:140] or "Bible"


def inject_usfx_metadata(xml_text: str, title: str, language: str, abbr: str, copyright_text: str) -> str:
    # Remove any previously injected metadata tags if re-running
    meta_block = (
        f"\n  <title>{escape(title)}</title>"
        f"\n  <language>{escape(language)}</language>"
        f"\n  <abbreviation>{escape(abbr)}</abbreviation>"
    )
    if copyright_text:
        meta_block += f"\n  <copyright>{escape(copyright_text)}</copyright>"

    m = re.search(r"<usfx\b[^>]*>", xml_text, flags=re.IGNORECASE)
    if not m:
        return xml_text
    insert_pos = m.end()
    return xml_text[:insert_pos] + meta_block + xml_text[insert_pos:]


def fetch_philippine_ids() -> list[str]:
    print(f"Fetching Philippine translation list from {DOWNLOAD_PAGE_URL} ...")
    req = urllib.request.Request(DOWNLOAD_PAGE_URL, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        html = resp.read().decode("utf-8", errors="replace")

    raw_ids = re.findall(
        r"<tr[^>]*>.*?Philippines.*?details\.php\?id=([^&'\"]+).*?</tr>",
        html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    seen = set()
    unique_ids = []
    for tid in raw_ids:
        tid = tid.strip()
        if tid and re.fullmatch(r"[A-Za-z0-9_-]+", tid) and tid not in seen:
            seen.add(tid)
            unique_ids.append(tid)
    return unique_ids


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch Philippine USFX Bible XMLs from eBible.org.")
    parser.add_argument("--out-dir", default=DEFAULT_OUT_DIR, help="Output directory for downloaded XML files.")
    args = parser.parse_args()
    out_dir = os.path.abspath(args.out_dir)

    os.makedirs(out_dir, exist_ok=True)
    ph_ids = fetch_philippine_ids()

    print(f"Fetching catalog metadata from {CATALOG_URL} ...")
    req = urllib.request.Request(CATALOG_URL, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        csv_bytes = resp.read()

    text = csv_bytes.decode("utf-8-sig")
    by_id = {}
    for row in csv.DictReader(io.StringIO(text)):
        tid = (row.get("translationId") or "").strip()
        if tid:
            by_id[tid] = row

    ph_rows = []
    for tid in ph_ids:
        row = by_id.get(tid)
        if not row:
            continue
        if (row.get("downloadable") or "").strip().lower() != "true":
            continue
        ph_rows.append(row)

    print(f"Found {len(ph_rows)} downloadable Philippine translations.")
    used_abbrs = set()
    ok_count = 0
    skip_count = 0

    for idx, row in enumerate(ph_rows, 1):
        tid = (row.get("translationId") or "").strip()
        if not tid:
            continue
        lang = (row.get("languageNameInEnglish") or row.get("languageName") or row.get("languageCode") or "").strip()
        title = (row.get("title") or row.get("shortTitle") or tid).strip()
        short_title = (row.get("shortTitle") or title).strip()
        copyright_text = (row.get("Copyright") or "").strip()

        base_abbr = re.sub(r"[^A-Z0-9]", "", tid.upper()) or "BIB"
        abbr = base_abbr
        suffix = 2
        while abbr in used_abbrs:
            abbr = f"{base_abbr}{suffix}"
            suffix += 1
        used_abbrs.add(abbr)

        out_name = safe_filename(f"{lang} - {short_title} ({abbr})") + ".xml"
        out_path = os.path.join(out_dir, out_name)
        if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
            ok_count += 1
            print(f"[{idx}/{len(ph_rows)}] EXISTS {abbr} -> {out_name}")
            continue

        zip_url = f"https://ebible.org/Scriptures/{tid}_usfx.zip"
        try:
            zreq = urllib.request.Request(zip_url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(zreq, timeout=60) as zresp:
                zbytes = zresp.read()
        except urllib.error.HTTPError as e:
            print(f"[{idx}/{len(ph_rows)}] SKIP {tid} ({lang}): HTTP {e.code}")
            skip_count += 1
            continue
        except Exception as e:
            print(f"[{idx}/{len(ph_rows)}] SKIP {tid} ({lang}): {e}")
            skip_count += 1
            continue

        try:
            with zipfile.ZipFile(io.BytesIO(zbytes)) as zf:
                usfx_names = [n for n in zf.namelist() if n.lower().endswith("_usfx.xml")]
                if not usfx_names:
                    usfx_names = [n for n in zf.namelist() if n.lower().endswith(".xml") and "booknames" not in n.lower() and "metadata" not in n.lower() and "vernacular" not in n.lower()]
                if not usfx_names:
                    print(f"[{idx}/{len(ph_rows)}] SKIP {tid}: no USFX XML in zip")
                    skip_count += 1
                    continue
                xml_raw = zf.read(usfx_names[0]).decode("utf-8-sig")
        except Exception as e:
            print(f"[{idx}/{len(ph_rows)}] SKIP {tid}: zip error {e}")
            skip_count += 1
            continue

        enriched_xml = inject_usfx_metadata(xml_raw, title, lang, abbr, copyright_text)
        tmp_path = f"{out_path}.tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            f.write(enriched_xml)
        os.replace(tmp_path, out_path)
        ok_count += 1
        print(f"[{idx}/{len(ph_rows)}] OK {abbr} -> {out_name}")

    print(f"\nDone! Saved {ok_count} Philippine Bible XMLs to {out_dir} (skipped {skip_count}).")


if __name__ == "__main__":
    main()
