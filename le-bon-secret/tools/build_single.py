#!/usr/bin/env python3
"""Bundle the prototype into one self-contained HTML file.

    python3 tools/build_single.py            # -> dist/le-bon-secret.html
    python3 tools/build_single.py out.html   # -> out.html

Stylesheet, scripts, fonts, images and the hero film are inlined (binary
files as data URIs), so the result opens from disk, from an e-mail
attachment or inside a sandboxed preview with no server and no network.
Only the Python standard library is used.
"""
import base64
import json
import mimetypes
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / "le-bon-secret.html"

MIME = {".woff2": "font/woff2", ".webp": "image/webp", ".mp4": "video/mp4", ".svg": "image/svg+xml"}


def data_uri(path: Path) -> str:
    mime = MIME.get(path.suffix) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def inline_script(code: str) -> str:
    # a literal "</script" inside the code would end the element early
    return "<script>\n" + code.replace("</script", "<\\/script") + "\n</script>"


def main() -> None:
    html = read("index.html")

    # stylesheet, with the four font files embedded
    css = read("css/lbs.css")
    css = re.sub(
        r'url\("\.\./(assets/fonts/[^"]+)"\)',
        lambda m: f'url("{data_uri(ROOT / m.group(1))}")',
        css,
    )
    html, n = re.subn(r'<link rel="stylesheet" href="css/lbs\.css">', lambda _: f"<style>\n{css}\n</style>", html)
    assert n == 1, "stylesheet link not found"

    # font preloads are pointless once the fonts are inline; the icon becomes a data URI
    html = re.sub(r'<link rel="preload" href="assets/fonts/[^>]+>\n?', "", html)
    html = html.replace('href="assets/emblem.svg"', f'href="{data_uri(ROOT / "assets/emblem.svg")}"')

    # every image / film the scripts ask for through asset()
    files = sorted((ROOT / "assets/img").rglob("*.webp")) + sorted((ROOT / "assets/video").glob("*.mp4"))
    inline = {p.relative_to(ROOT).as_posix(): data_uri(p) for p in files}
    boot = "window.LBS_INLINE=" + json.dumps(inline, separators=(",", ":")) + ";"

    scripts = inline_script(boot) + "\n" + inline_script(read("js/data.js")) + "\n" + inline_script(read("js/lbs.js"))
    html, n = re.subn(
        r'<script src="js/data\.js"></script>\s*<script src="js/lbs\.js"></script>', lambda _: scripts, html
    )
    assert n == 1, "script tags not found"

    left = re.findall(r'(?:src|href)="(?:assets|css|js)/[^"]+"', html)
    assert not left, f"still external: {left}"

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT}  {OUT.stat().st_size / 1e6:.2f} MB  ({len(inline)} media files inlined)")


if __name__ == "__main__":
    main()
