#!/usr/bin/env python3
"""Bundle Starlight Kitchen into one self-contained HTML file (index.html).

The sources live in src/ as separate files; the output inlines the stylesheet
and every script, so the game can be opened directly in any browser or shared
as a single file.

Usage: python3 starlight-kitchen/build.py
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"

html = (SRC / "index.html").read_text(encoding="utf-8")


def read(name: str) -> str:
    text = (SRC / name).read_text(encoding="utf-8")
    assert "</script" not in text.lower() and "</style" not in text.lower(), f"{name} would close its own tag"
    return text.rstrip() + "\n"


def inline_css(match: re.Match) -> str:
    return "<style>\n" + read(match.group(1)) + "</style>"


def inline_js(match: re.Match) -> str:
    return "<script>\n" + read(match.group(1)) + "</script>"


# only local files: anything with a scheme (the web-font stylesheet) is left alone
html, n_css = re.subn(r'<link rel="stylesheet" href="(?!https?:)([^"]+\.css)">', inline_css, html)
html, n_js = re.subn(r'<script src="(?!https?:)([^"]+\.js)"></script>', inline_js, html)

assert n_css == 1, f"expected 1 local stylesheet, inlined {n_css}"
assert n_js == 6, f"expected 6 local scripts, inlined {n_js}"
assert not re.search(r'(?:src|href)="(?!https?:|#)[^"]*\.(?:js|css)"', html), "a local file was left linked"

out = ROOT / "index.html"
out.write_text(html, encoding="utf-8")
print(f"Built {out} ({out.stat().st_size:,} bytes)")
