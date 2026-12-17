#!/bin/bash
# Create an isolated worktree from origin/main that can run tsc, jest and relay — for model comparisons or
# parallel fixing on a big machine. Normal sweeps fix in the main checkout instead (Metro serves only that).
# usage: worktree_setup.sh <branch> <dir-name>      e.g. worktree_setup.sh exp/pbrw-2307-opus eigen-exp-2307-opus
# Remove later with: git worktree remove --force ../<dir-name>   (the branch is kept)
set -euo pipefail
branch="$1"; name="$2"
main=$(git rev-parse --show-toplevel)
dir="$(dirname "$main")/$name"

git -C "$main" fetch -q origin main
# Husky's post-checkout hook fails in a fresh worktree (no node_modules yet), so skip hooks while creating it.
git -C "$main" -c core.hooksPath=/dev/null worktree add -q -b "$branch" "$dir" origin/main
ln -s "$main/node_modules" "$dir/node_modules"
# Jest needs this gitignored file; copy it read-only, never commit it
[ -f "$main/ios/Artsy/App/EchoNew.json" ] && cp "$main/ios/Artsy/App/EchoNew.json" "$dir/ios/Artsy/App/EchoNew.json"
(cd "$dir" && yarn relay >/dev/null)
echo "ready: $dir (branch $branch)"
echo "Notes: husky can't run here — run tsc/jest/lint by hand and commit with --no-verify."
echo "       Run touched test files only: yarn jest <files> --maxWorkers=2 (never --findRelatedTests)."
