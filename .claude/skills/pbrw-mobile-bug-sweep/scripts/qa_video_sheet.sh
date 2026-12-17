#!/bin/bash
# Download a QA video (e.g. a signed Notion file URL) and tile ~16 evenly spaced frames into one image,
# so the whole recording can be read with a single image instead of watching it.
# usage: qa_video_sheet.sh '<url>' <out-dir> [frames=16]
# Writes <out-dir>/qa.mp4 and <out-dir>/sheet.png (8 columns, 200px-wide frames). Signed Notion URLs expire
# after ~5 minutes, so run this right after fetching the URL.
set -euo pipefail
url="$1"; out="$2"; frames="${3:-16}"
mkdir -p "$out"
curl -sfL -o "$out/qa.mp4" "$url" || { echo "download failed (expired or needs login?)" >&2; exit 1; }
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/qa.mp4")
fps=$(python3 -c "print(max(0.0001, round($frames / max($dur, 0.1), 4)))")
rows=$(( (frames + 7) / 8 ))
ffmpeg -v error -y -i "$out/qa.mp4" -vf "fps=$fps,scale=200:-2,tile=8x$rows" -frames:v 1 "$out/sheet.png"
echo "duration ${dur}s, $fps fps sampled → $out/sheet.png (read left-to-right, top-to-bottom)"
echo "Zoom into a moment: ffmpeg -ss <sec> -i $out/qa.mp4 -frames:v 1 -vf scale=400:-2 $out/at.png"
