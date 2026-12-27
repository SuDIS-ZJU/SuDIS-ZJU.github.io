#!/usr/bin/env python3
"""Audit Hugo's rendered public output using only the Python standard library."""

from __future__ import annotations

import argparse
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


EXPECTED_ROUTES = (
    "en/index.html",
    "en/publication/index.html",
    "en/people/index.html",
    "zh/index.html",
    "zh/post/index.html",
    "robots.txt",
    "assets/pub-recent.dat",
    "assets/people-directory.dat",
)
FORBIDDEN_ROUTES = (
    "en/admin/index.html",
    "zh/admin/index.html",
    "en/event/example/index.html",
    "zh/event/example/index.html",
    "authors/admin/home/index.html",
    "en/index.json",
    "publications.bib",
)
FORBIDDEN_ROUTE_PREFIXES = (
    ("zh", "publication"),
    ("zh", "people"),
    ("zh", "authors"),
    ("media", "avatars"),
)
FORBIDDEN_ROUTE_SEGMENTS = {
    "tags",
    "categories",
    "publication-type",
    "tag",
    "category",
    "author",
}
REQUIRED_ROBOTS_AGENTS = (
    "*",
    "Googlebot",
    "Google-Extended",
    "Bingbot",
    "Baiduspider",
    "GPTBot",
    "ChatGPT-User",
    "OAI-SearchBot",
    "ClaudeBot",
    "Claude-Web",
    "anthropic-ai",
    "CCBot",
    "Bytespider",
    "PerplexityBot",
    "Meta-ExternalAgent",
    "FacebookBot",
    "Amazonbot",
    "Applebot",
    "Applebot-Extended",
    "cohere-ai",
    "Diffbot",
    "Scrapy",
    "DataForSeoBot",
)
DAT_FILES = (
    "assets/pub-recent.dat",
    "assets/people-directory.dat",
)
NO_EMAIL_PAGES = (
    "en/publication/index.html",
    "en/people/index.html",
    "en/index.html",
    "zh/index.html",
)
EMAIL_MARKERS = ("@zju.edu.cn", "@gmail.com")


class RenderedPage(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.description = ""
        self.robots_meta = ""
        self.tdm_reservation = ""
        self.has_main_nosnippet = False
        self.has_rss_link = False
        self.is_redirect = False
        self.references: list[tuple[str, str]] = []
        self.ids: set[str] = set()
        self.labels: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        attr_names = {k.lower() for k, _ in attrs}
        if values.get("id"):
            self.ids.add(values["id"] or "")
        if tag == "label" and values.get("for"):
            self.labels.append(values["for"] or "")
        if tag == "main" and "data-nosnippet" in attr_names:
            self.has_main_nosnippet = True
        if tag == "meta":
            name = (values.get("name") or "").lower()
            content = (values.get("content") or "").strip()
            if name == "description":
                self.description = content
            elif name == "robots":
                self.robots_meta = content.lower()
            elif name == "tdm-reservation":
                self.tdm_reservation = content
            if (values.get("http-equiv") or "").lower() == "refresh":
                refresh = values.get("content") or ""
                match = re.search(r"(?:^|;)\s*url\s*=\s*['\"]?([^'\"]+)['\"]?", refresh, re.I)
                if match:
                    self.is_redirect = True
                    self.references.append(("redirect", match.group(1).strip()))
                else:
                    self.references.append(("malformed-redirect", refresh))

        if tag == "a" and "href" in values:
            self.references.append(("link", values.get("href") or ""))
        if tag == "link":
            rel_tokens = set((values.get("rel") or "").lower().split())
            link_type = (values.get("type") or "").lower()
            if "alternate" in rel_tokens and link_type == "application/rss+xml":
                self.has_rss_link = True
            if "href" in values:
                self.references.append(("asset", values.get("href") or ""))
        for attr in ("src", "poster", "data-src"):
            if attr in values:
                self.references.append(("asset", values.get(attr) or ""))
        if "srcset" in values:
            for candidate in (values.get("srcset") or "").split(","):
                url = candidate.strip().split()
                if url:
                    self.references.append(("asset", url[0]))
        if tag == "img" and "alt" not in values:
            self.references.append(("missing-alt", ""))


def _route_target(root: Path, page_path: Path, reference: str, base_path: str, host: str) -> Path | None:
    parsed = urlsplit(reference)
    if parsed.scheme.lower() in {"mailto", "tel", "javascript", "data", "blob"}:
        return None
    if parsed.netloc and parsed.netloc.lower() != host:
        return None
    path = unquote(parsed.path)
    if not path:
        return None
    if path.startswith("/"):
        if base_path and (path == base_path or path.startswith(base_path + "/")):
            path = path[len(base_path):]
        target = root / path.lstrip("/")
    else:
        target = page_path.parent / path
    target = target.resolve()
    if target != root and root not in target.parents:
        raise ValueError("path resolves outside build directory")
    if target.is_dir() or not target.suffix:
        target /= "index.html"
    return target


def _host_for(root: Path, base_url: str | None) -> tuple[str, str]:
    if not base_url:
        config = Path(__file__).resolve().parents[1] / "config" / "_default" / "hugo.yaml"
        if config.is_file():
            match = re.search(r"(?m)^baseURL:\s*['\"]?([^'\"\s]+)", config.read_text(encoding="utf-8"))
            if match:
                base_url = match.group(1)
    parsed = urlsplit(base_url or "")
    base_path = unquote(parsed.path.rstrip("/"))
    return parsed.netloc.lower(), base_path


def _check_redirects(root: Path, base_path: str, host: str, failures: list[str]) -> None:
    for redirects_file in root.rglob("_redirects"):
        for line_number, line in enumerate(redirects_file.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            columns = line.split()
            if len(columns) < 2:
                failures.append(f"{redirects_file.relative_to(root)}:{line_number}: malformed redirect")
                continue
            try:
                target = _route_target(root, redirects_file, columns[1], base_path, host)
            except ValueError as error:
                failures.append(f"{redirects_file.relative_to(root)}:{line_number}: {error}: {columns[1]}")
                continue
            if target is not None and not target.exists():
                failures.append(f"{redirects_file.relative_to(root)}:{line_number}: missing redirect target {columns[1]}")


def _check_robots_txt(root: Path, failures: list[str]) -> None:
    robots_path = root / "robots.txt"
    if not robots_path.is_file():
        return
    text = robots_path.read_text(encoding="utf-8", errors="replace")
    if re.search(r"(?im)^\s*sitemap\s*:", text):
        failures.append("robots.txt: must not contain a Sitemap directive")

    disallowed_agents: set[str] = set()
    current_agents: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line:
            current_agents = []
            continue
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        key = key.strip().lower()
        value = value.strip()
        if key == "user-agent":
            current_agents.append(value)
        elif key == "disallow" and value == "/":
            disallowed_agents.update(current_agents)

    for agent in REQUIRED_ROBOTS_AGENTS:
        if agent not in disallowed_agents:
            failures.append(f"robots.txt: missing Disallow: / rule for User-agent: {agent}")


def _check_dat_files(root: Path, failures: list[str]) -> None:
    for rel in DAT_FILES:
        path = root / rel
        if not path.is_file():
            continue
        raw = path.read_bytes()
        if b"\x00" in raw:
            failures.append(f"{rel}: contains NUL byte")
        try:
            raw.decode("ascii")
        except UnicodeDecodeError:
            failures.append(f"{rel}: must be pure ASCII")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build_directory", type=Path, help="Hugo output directory")
    parser.add_argument("--base-url", help="Public base URL, used to check same-origin absolute URLs")
    args = parser.parse_args()
    root = args.build_directory.resolve()
    if not root.is_dir():
        parser.error(f"build directory does not exist: {root}")

    host, base_path = _host_for(root, args.base_url)
    failures: list[str] = []
    pages = sorted(root.rglob("*.html"))
    if not pages:
        failures.append("build output contains no HTML pages")

    for route in EXPECTED_ROUTES:
        if not (root / route).is_file():
            failures.append(f"missing expected route: {route}")
    for route in FORBIDDEN_ROUTES:
        if (root / route).exists():
            failures.append(f"unexpected public route: {route}")

    for cite_bib in root.glob("en/publication/*/cite.bib"):
        failures.append(f"unexpected bibliography export: {cite_bib.relative_to(root)}")

    for path in root.rglob("*"):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        relative_parts = rel.parts
        if FORBIDDEN_ROUTE_SEGMENTS.intersection(relative_parts):
            failures.append(f"unexpected taxonomy or author route: {rel}")
        if any(relative_parts[: len(prefix)] == prefix for prefix in FORBIDDEN_ROUTE_PREFIXES):
            failures.append(f"unexpected disallowed route: {rel}")
        if path.suffix.lower() == ".pdf":
            failures.append(f"unexpected PDF artifact: {rel}")
        if path.suffix.lower() == ".xml":
            xml_text = path.read_text(encoding="utf-8", errors="replace")
            if re.search(r"<\s*url(?:\s|>)", xml_text, re.I) or re.search(r"<\s*item(?:\s|>)", xml_text, re.I):
                failures.append(f"unexpected XML entry element in: {rel}")

    _check_robots_txt(root, failures)
    _check_dat_files(root, failures)

    for rel in NO_EMAIL_PAGES:
        page_path = root / rel
        if not page_path.is_file():
            continue
        content = page_path.read_text(encoding="utf-8", errors="replace").lower()
        for marker in EMAIL_MARKERS:
            if marker in content:
                failures.append(f"{rel}: unexpected email marker {marker}")

    for page_path in pages:
        page = RenderedPage()
        page.feed(page_path.read_text(encoding="utf-8", errors="replace"))
        relpath = page_path.relative_to(root)
        if not page.is_redirect:
            if not page.description:
                failures.append(f"{relpath}: missing meta description")
            if "noindex" not in page.robots_meta or "noai" not in page.robots_meta:
                failures.append(f"{relpath}: meta robots must include noindex and noai")
            if page.tdm_reservation != "1":
                failures.append(f"{relpath}: missing meta tdm-reservation=1")
            if not page.has_main_nosnippet:
                failures.append(f"{relpath}: missing data-nosnippet on <main>")
            if page.has_rss_link:
                failures.append(f"{relpath}: unexpected RSS alternate link")
        for label_target in page.labels:
            if label_target not in page.ids:
                failures.append(f"{relpath}: label target does not exist: {label_target}")
        for kind, reference in page.references:
            if kind == "malformed-redirect":
                failures.append(f"{relpath}: malformed meta refresh {reference!r}")
                continue
            if kind == "missing-alt":
                failures.append(f"{relpath}: image missing alt attribute")
                continue
            parsed = urlsplit(reference)
            if parsed.netloc and host and parsed.netloc.lower() != host:
                continue
            try:
                target = _route_target(root, page_path, reference, base_path, host)
            except ValueError as error:
                failures.append(f"{relpath}: {error}: {reference}")
                continue
            if target is not None and not target.exists():
                failures.append(f"{relpath}: broken internal {kind} {reference}")

    _check_redirects(root, base_path, host, failures)
    if failures:
        print("\n".join(failures), file=sys.stderr)
        print(f"FAIL: {len(failures)} public site issue(s)", file=sys.stderr)
        return 1
    print(f"PASS: audited {len(pages)} rendered pages, local links/assets, and redirects")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
