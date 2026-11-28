"""Build the ZIP for the café's PHP web host. Usage: python3 _tools/package_hosting.py OUTPUT.zip"""

import argparse
import os
import tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parent.parent
PREVIEW_META = b'<meta name="robots" content="noindex" data-preview-only>'
ASSET_TYPES = {
    "css": {".css"},
    "js": {".js"},
    "fonts": {".woff", ".woff2", ".txt"},
    "media": {".webp", ".png", ".jpg", ".jpeg", ".pdf"},
}


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.ids = []
        self.links = []
        self.headings = 0
        self.feed(data.decode("utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if "id" in attr:
            self.ids.append(attr["id"])
        if tag == "h1":
            self.headings += 1
        for key in ("href", "src", "action"):
            if attr.get(key):
                self.links.append(attr[key])
        for item in attr.get("srcset", "").split(","):
            if item.strip():
                self.links.append(item.split()[0])


def hosting_files():
    files = [ROOT / name for name in (".htaccess", "anfrage.php", "robots.txt", "sitemap.xml")]
    files.extend(ROOT.glob("*.html"))
    files.extend((ROOT / "feiern").glob("*.html"))
    for folder, extensions in ASSET_TYPES.items():
        for path in (ROOT / "assets" / folder).rglob("*"):
            if path.is_file() and path.suffix.lower() in extensions and not any(
                part.startswith(".") for part in path.relative_to(ROOT).parts
            ):
                files.append(path)
    return sorted(files)


def content_for_host(path):
    data = path.read_bytes()
    if path.suffix == ".html" and path.name != "404.html":
        if data.count(PREVIEW_META) != 1:
            raise ValueError(f"Missing or duplicate preview robots tag in {path}")
        data = data.replace(PREVIEW_META, b"", 1)
    if path == ROOT / "datenschutz.html":
        start = b"<!-- hosting-info:start -->"
        end = b"<!-- hosting-info:end -->"
        if data.count(start) != 1 or data.count(end) != 1 or data.index(start) > data.index(end):
            raise ValueError("Expected one marked hosting section in datenschutz.html")
        hosting = (ROOT / "_tools" / "datenschutz-hosting.html").read_bytes().strip()
        if not hosting:
            raise ValueError("The hosting privacy notice is empty")
        data = data[:data.index(start)] + hosting + data[data.index(end) + len(end):]
    return data


def check_pages(files):
    members = set(files)
    pages = {p: Page(content_for_host(p)) for p in files if p.suffix == ".html"}
    count = 0
    for path, page in pages.items():
        if page.headings != 1 or len(page.ids) != len(set(page.ids)):
            raise ValueError(f"Invalid main heading or duplicate id in {path}")
        for link in page.links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            target = path
            if url.path:
                decoded = unquote(url.path)
                target = (ROOT / decoded.lstrip("/") if decoded.startswith("/") else path.parent / decoded).resolve()
            if target not in members or (url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids):
                raise ValueError(f"{path.relative_to(ROOT)} links to missing target {link!r}")
            count += 1
    ElementTree.parse(ROOT / "sitemap.xml")
    return len(pages), count


def build(destination):
    if destination.suffix.lower() != ".zip":
        raise ValueError("Please provide a destination ending in .zip")
    files = hosting_files()
    pages, checks = check_pages(files)
    # Use a fixed ZIP timestamp and permissions so a fresh checkout yields the same archive.
    with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as temp:
        temp_path = Path(temp.name)
    try:
        with ZipFile(temp_path, "w") as archive:
            for path in files:
                name = path.relative_to(ROOT).as_posix()
                entry = ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content_for_host(path), compress_type=ZIP_DEFLATED, compresslevel=5)
        with ZipFile(temp_path) as archive:
            if archive.testzip() is not None:
                raise ValueError("ZIP integrity check failed")
        os.replace(temp_path, destination)
    finally:
        temp_path.unlink(missing_ok=True)
    print(f"{pages} HTML pages, {checks} checked local links, {len(files)} hosting files: {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination)
