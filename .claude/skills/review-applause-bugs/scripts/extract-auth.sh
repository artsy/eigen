#!/usr/bin/env bash
# Extract Applause auth (appl-auth-tkn + XSRF-TOKEN) from a "Copy as cURL"
# that is currently on the macOS clipboard, and print `export` lines.
#
# Usage:  eval "$(extract-auth.sh)"
#
# Nothing is written to disk. The token lives only in your shell env.
set -euo pipefail
src="$(pbpaste)"
tkn="$(printf '%s' "$src"  | grep -oE 'appl-auth-tkn=[^;'"'"'[:space:]]+' | head -1 | cut -d= -f2-)"
xsrf="$(printf '%s' "$src" | grep -oE 'XSRF-TOKEN=[^;'"'"'[:space:]]+'   | head -1 | cut -d= -f2-)"
if [ -z "${tkn:-}" ] || [ -z "${xsrf:-}" ]; then
  echo "echo 'ERROR: could not find appl-auth-tkn / XSRF-TOKEN in the clipboard cURL. Copy an Applause request as cURL (bash) first.'" >&2
  exit 1
fi
printf 'export APPL_AUTH_TKN=%q\n' "$tkn"
printf 'export APPL_XSRF=%q\n' "$xsrf"
echo 'echo "✓ Applause auth loaded into APPL_AUTH_TKN / APPL_XSRF (valid ~24h from capture)."'
