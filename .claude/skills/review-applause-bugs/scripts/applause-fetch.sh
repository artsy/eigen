#!/usr/bin/env bash
# Fetch all bugs for an Applause test cycle + per-bug details + attachments,
# and write local markdown briefs. Replaces the "export to Jira so Claude can read" step.
#
# Auth from env (never written to disk):
#     eval "$(extract-auth.sh)"
# Usage:
#     applause-fetch.sh <testCycleId> [outDir] [maxBugs]
#   e.g. applause-fetch.sh 569675
#        applause-fetch.sh 569675 cycle-569675 2   # smoke test: first 2 bugs
set -euo pipefail
CYCLE="${1:?usage: applause-fetch.sh <testCycleId> [outDir] [maxBugs]}"
OUT="${2:-$HOME/applause-triage/cycle-$CYCLE}"
LIMIT="${3:-0}"   # 0 = all
: "${APPL_AUTH_TKN:?run first: eval \"\$(extract-auth.sh)\"}"
: "${APPL_XSRF:?run first: eval \"\$(extract-auth.sh)\"}"
BASE="https://platform.applause.com"
mkdir -p "$OUT"

echo "→ fetching bug list for cycle $CYCLE ..."
curl -s "$BASE/api/bugs/search" \
  -H 'content-type: application/json' -H "x-xsrf-token: $APPL_XSRF" \
  -H 'x-ajaxrequest: 1' -H 'x-utest-roles: [4]' \
  -b "appl-auth-tkn=$APPL_AUTH_TKN; XSRF-TOKEN=$APPL_XSRF" \
  --data-raw "{\"sortField\":\"bugTrackingIssueId\",\"sortDirection\":\"desc\",\"pageNumber\":1,\"pageSize\":500,\"testCycleId\":$CYCLE,\"fixWorthinessLevel\":[],\"bugType\":[],\"bugExecutionType\":[],\"bugStatus\":[],\"bugSeverity\":[],\"resolveType\":[],\"btsExportedBugsOnly\":false,\"showAllBugsInMyAgencies\":false,\"onlyKnownBugs\":false,\"includeClosedTestCycles\":false,\"productId\":[],\"companyId\":[],\"includeInternalBugs\":true,\"testCaseId\":null,\"source\":[],\"component\":\"\",\"build\":\"\",\"tester\":\"\",\"customFields\":{},\"testingType\":[]}" \
  > "$OUT/_list.json"
n=$(jq '.data.results | length' "$OUT/_list.json")
echo "  found $n bugs"

# enum reference (handy for the triage script) + flat index
jq -r '[.data.results[]|select(.bugChangeReasonId!=null and .bugChangeReasonId>0)|"\(.bugChangeReasonId)=\(.bugChangeReasonDescriptor.name)"]|unique|("reject reasons seen: "+ (join(", ")))' "$OUT/_list.json" > "$OUT/_enums.txt" || true
# key the per-bug dir on bugTrackingIssueId (PBRW-N) when it exists, else the Applause id —
# in the API-driven flow fetch runs before any Jira export, so most bugs have no PBRW yet.
jq -r '.data.results[] | "\(.id)\t\(.bugTrackingIssueId // .id)"' "$OUT/_list.json" > "$OUT/_ids.tsv"

# top-level index.md
{
  echo "# Applause cycle $CYCLE — $n bugs"; echo
  echo "| PBRW | Applause | Status | Severity | Value | Subject |"
  echo "|---|---|---|---|---|---|"
  jq -r '.data.results[] | "| \(.bugTrackingIssueId) | \(.id) | \(.bugStatusDescriptor.name) | \(.bugSeverityDescriptor.name) | \(.fixWorthinessLevelDescriptor.name // "—") | \(.subject|gsub("\\|";"/")) |"' "$OUT/_list.json"
} > "$OUT/index.md"

i=0
while IFS=$'\t' read -r id key; do
  i=$((i+1)); [ "$LIMIT" -gt 0 ] && [ "$i" -gt "$LIMIT" ] && break
  d="$OUT/$key"; mkdir -p "$d/attachments"
  curl -s "$BASE/api/community-bugs/$id/details" -b "appl-auth-tkn=$APPL_AUTH_TKN" > "$d/detail.json"
  jq -r '.data | "# \(.bugTrackingIssueId) — \(.subject)\n\n- Applause id: `\(.id)`  (community-issues/\(.id))\n- Status: \(.bugStatusDescriptor.name) | Severity: \(.bugSeverityDescriptor.name) | Value: \(.fixWorthinessLevelDescriptor.name // "—") | Reason: \(.bugChangeReasonDescriptor.name // "—")\n- Tester: \(.testerName) | Reproductions: \(.numberOfReproducers)\n\n## Expected\n\(.expectedResult // "—")\n\n## Actual\n\(.result // "—")\n\n## Attachments\n" + ([.attachments[]? | "- \(.storageUrl)"] | join("\n"))' "$d/detail.json" > "$d/brief.md"
  # download attachments (cookie-auth)
  a=0
  while read -r url; do
    [ -z "$url" ] && continue
    case "$url" in /*) url="$BASE$url";; esac   # storageUrl can be relative
    ext="${url##*.}"; ext="${ext%%\?*}"
    case "$ext" in ""|*/*) ext=bin;; esac       # no real extension -> don't let a path land in the filename
    curl -s -L "$url" -b "appl-auth-tkn=$APPL_AUTH_TKN" -o "$d/attachments/att-$a.$ext"
    a=$((a+1))
  done < <(jq -r '.data.attachments[]?.storageUrl' "$d/detail.json")
  printf '  %-12s %-16s %s attachments\n' "$key" "($id)" "$a"
done < "$OUT/_ids.tsv"

echo "✓ done → $OUT   (index.md, per-bug <PBRW>/brief.md + attachments/)"
cat "$OUT/_enums.txt" 2>/dev/null || true
