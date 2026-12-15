#!/usr/bin/env python3
"""
Bundles the modular DN2 Patch Breeder files from src/ into a single
self-contained offline HTML file (dist/dn2-breeder-offline.html).
"""

import os
import re

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
SRC_DIR = os.path.join(ROOT_DIR, "src")
DIST_DIR = os.path.join(ROOT_DIR, "dist")
OUTPUT_FILE = os.path.join(DIST_DIR, "dn2-breeder-offline.html")

JS_FILES = [
    "dn2-map.js",
    "midi-engine.js",
    "presets.js",
    "genetics.js",
    "app.js",
]

def read_file(name):
    path = os.path.join(SRC_DIR, name)
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def build():
    os.makedirs(DIST_DIR, exist_ok=True)
    html = read_file("index.html")
    css = read_file("style.css")

    html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="style\.css"\s*/?>',
        lambda _: f"<style>\n{css}\n</style>",
        html,
        count=1,
    )

    for js_file in JS_FILES:
        html = re.sub(
            rf'<script\s+src="{re.escape(js_file)}"\s*>\s*</script>\s*',
            "",
            html,
        )

    bundled_js = "\n\n".join(
        f"// === {js_file} ===\n{read_file(js_file)}" for js_file in JS_FILES
    )
    html = html.replace("</body>", f"<script>\n{bundled_js}\n</script>\n</body>", 1)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"Built offline bundle: {OUTPUT_FILE} ({os.path.getsize(OUTPUT_FILE):,} bytes)")

if __name__ == "__main__":
    build()
