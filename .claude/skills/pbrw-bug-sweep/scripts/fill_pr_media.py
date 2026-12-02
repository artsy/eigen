#!/usr/bin/env python3
"""fill_pr_media.py PR MAP.json  -- replace _video:/_screenshot: placeholders in a PR body with uploaded media.

MAP.json: {"pbrw1650_before.mp4": "https://github.com/user-attachments/assets/...", ...}
Parts whose file has no URL in the map are left as the original placeholder text.
"""
import json, os, re, subprocess, sys

pr, map_path = sys.argv[1], sys.argv[2]
urls = json.load(open(map_path))
body = subprocess.check_output(
    ["gh", "pr", "view", pr, "--json", "body", "-q", ".body"], text=True
)
if body.endswith("\n"):
    body = body[:-1]

CELL = re.compile(r"_(?:video|screenshot|image)s?: (.*?)_(?= \||$)", re.M)
PART = re.compile(r"^(pbrw\d+[A-Za-z0-9_]*\.(?:mp4|png))(?: \((.*)\))?$")


def media(url, name):
    if name.endswith(".mp4"):
        return f'<video src="{url}" width="260"></video>'
    return f'<img src="{url}" width="260" />'


def repl(m):
    inner = m.group(1)
    out, changed = [], False
    for part in [p.strip() for p in re.split(r" \+ (?=pbrw)", inner)]:
        pm = PART.match(part)
        if pm and pm.group(1) in urls:
            tag = media(urls[pm.group(1)], pm.group(1))
            cap = f"<br><sub>{pm.group(2)}</sub>" if pm.group(2) else ""
            out.append(tag + cap)
            changed = True
        else:
            out.append(f"_{part}_")
    return "<br>".join(out) if changed else m.group(0)


new = CELL.sub(repl, body)
if new == body:
    print(f"#{pr}: nothing replaced")
    sys.exit(1)
open(out := f"{os.environ.get('TMPDIR', '/tmp')}/pr_{pr}_body.md", "w").write(new + "\n")
subprocess.check_call(["gh", "pr", "edit", pr, "--body-file", out])
print(f"#{pr}: updated ({body.count('_video:') + body.count('_screenshot:')} placeholders seen)")
