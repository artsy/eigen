#!/usr/bin/env python3
"""fill_pr_media.py PR MEDIA_DIR  -- upload the media a PR body's placeholders name, and put it in place.

PR is a number (run from the eigen checkout) or a PR URL. Placeholders, written by pbrw-fixer, look like
`_video: pbrw1650_before.mp4 (caption)_`, or several parts joined with ` + `. Each file is looked up in
MEDIA_DIR; parts whose file isn't there stay as placeholder text.

Needs gh >= 2.99 for `--attach`. gh only rewrites Markdown references (`![a](./f.png)`, `[a](./f.mp4)`) to
the uploaded URL, never HTML tags, so this makes two edits: the first uploads with Markdown links where
the placeholders were, the second turns those links into sized <img>/<video> tags for the table.
"""
import os, re, subprocess, sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
pr, media_dir = sys.argv[1], os.path.abspath(sys.argv[2])

ver = subprocess.check_output(["gh", "--version"], text=True).split()[2]
if tuple(int(x) for x in ver.split(".")[:2]) < (2, 99):
    sys.exit(f"gh {ver} has no --attach: run `brew upgrade gh` (needs 2.99+)")


def view(ref):
    r = subprocess.run(
        ["gh", "pr", "view", ref, "--json", "url,body", "-q", '.url + "\\n" + .body'], capture_output=True, text=True
    )
    if r.returncode:
        sys.exit(r.stderr)
    url, body = r.stdout.split("\n", 1)
    return url, body.rstrip("\n")


def edit(url, body, attach=()):
    path = os.path.join(media_dir, f".pr_body_{os.getpid()}.md")
    open(path, "w").write(body + "\n")
    cmd = ["gh", "pr", "edit", url, "--body-file", path]
    for f in attach:
        cmd += ["--attach", f"./{f}"]
    # cwd = media_dir: the --attach paths and the body's ./refs both resolve there
    r = subprocess.run(cmd, cwd=media_dir, capture_output=True, text=True)
    os.remove(path)
    if r.returncode:  # stderr otherwise only carries gh's "hint:" noise
        print(r.stderr, file=sys.stderr)
    return r.returncode


url, body = view(pr)

CELL = re.compile(r"_((?:video|screenshot|image)s?): (.*?)_(?= \||<br>|$)", re.M)
PART = re.compile(r"^(pbrw\d+[A-Za-z0-9_]*\.(?:mp4|mov|png|jpe?g|gif))(?: \((.*)\))?$")
TOKEN = "media:"  # link text that marks this script's links for the second pass
files = []


def to_links(m):
    out, changed = [], False
    kind = m.group(1)
    for part in [p.strip() for p in re.split(r" \+ (?=pbrw)", m.group(2))]:
        pm = PART.match(part)
        if pm and os.path.isfile(os.path.join(media_dir, pm.group(1))):
            name = pm.group(1)
            files.append(name)
            cap = f"<br><sub>{pm.group(2)}</sub>" if pm.group(2) else ""
            out.append(f"[{TOKEN}{name}](./{name}){cap}")
            changed = True
        else:
            out.append(f"_{kind}: {part}_")  # keep the prefix so a rerun finds it
    return "<br>".join(out) if changed else m.group(0)


linked = CELL.sub(to_links, body)
if not files:
    sys.exit(f"{url}: no placeholder names a file in {media_dir}")
files = list(dict.fromkeys(files))
if edit(url, linked, files) != 0:
    sys.exit(f"{url}: upload edit failed; 0/{len(files)} files uploaded, the body is unchanged")

# Second pass: uploaded links -> sized tags; links gh couldn't upload -> back to placeholder text.
_, uploaded = view(url)
LINK = re.compile(r"\[" + re.escape(TOKEN) + r"([^\]]+)\]\(([^)\s]+)\)")


done = set()


def to_tag(m):
    name, src = m.group(1), m.group(2)
    is_video = name.endswith((".mp4", ".mov"))
    if not src.startswith("https://"):
        return f"_{'video' if is_video else 'screenshot'}: {name}_"  # a placeholder a rerun picks up
    done.add(name)
    if is_video:
        return f'<video src="{src}" width="260"></video>'
    return f'<img src="{src}" width="260" />'


final = LINK.sub(to_tag, uploaded)
failed = [n for n in files if n not in done]
if edit(url, final) != 0:
    sys.exit(f"{url}: second edit failed; the body still has [{TOKEN}...] links")
print(f"{url}: {len(files) - len(failed)}/{len(files)} files uploaded" + (f"; failed: {', '.join(failed)}" if failed else ""))
sys.exit(1 if failed else 0)
