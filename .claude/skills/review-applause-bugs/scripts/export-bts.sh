#!/usr/bin/env bash
# Export APPROVED Applause bugs to Jira (PBRW) via Applause's native BTS export.
# This is how "create PBRW tickets for the approved subset only" happens — using the
# configured BTS integration (proper field mapping / attachments / linkage), not a hand-rolled issue.
#
# Auth from env:  eval "$(extract-auth.sh)"
# Usage:
#   export-bts.sh <cycleId>                 # dry-run: list approved & not-yet-exported bugs
#   export-bts.sh <cycleId> --go            # export them (one batch call)
#   export-bts.sh --ids 7344225,7344226 --go
set -euo pipefail
BASE="https://platform.applause.com"
BTS_CONFIG_ID="${APPL_BTS_CONFIG_ID:-9592}"   # Artsy Jira integration (from captured UI export)

CYCLE=""; IDS=""; GO=0
while [ $# -gt 0 ]; do
  case "$1" in
    --go) GO=1;;
    --ids) IDS="$2"; shift;;
    --bts) BTS_CONFIG_ID="$2"; shift;;
    *) CYCLE="$1";;
  esac; shift
done

: "${APPL_AUTH_TKN:?run first: eval \"\$(extract-auth.sh)\"}"
: "${APPL_XSRF:?run first: eval \"\$(extract-auth.sh)\"}"

if [ -z "$IDS" ]; then
  [ -n "$CYCLE" ] || { echo "usage: export-bts.sh <cycleId> [--go]  |  --ids a,b --go"; exit 2; }
  # fetch list, select bugs that are Approved (status 2) AND not yet exported (no bugTrackingIssueId)
  list="$(curl -s "$BASE/api/bugs/search" -H 'content-type: application/json' \
    -H "x-xsrf-token: $APPL_XSRF" -H 'x-ajaxrequest: 1' -H 'x-utest-roles: [4]' \
    -b "appl-auth-tkn=$APPL_AUTH_TKN; XSRF-TOKEN=$APPL_XSRF" \
    --data-raw "{\"sortField\":\"bugTrackingIssueId\",\"sortDirection\":\"desc\",\"pageNumber\":1,\"pageSize\":500,\"testCycleId\":$CYCLE,\"fixWorthinessLevel\":[],\"bugType\":[],\"bugExecutionType\":[],\"bugStatus\":[],\"bugSeverity\":[],\"resolveType\":[],\"btsExportedBugsOnly\":false,\"showAllBugsInMyAgencies\":false,\"onlyKnownBugs\":false,\"includeClosedTestCycles\":false,\"productId\":[],\"companyId\":[],\"includeInternalBugs\":true,\"testCaseId\":null,\"source\":[],\"component\":\"\",\"build\":\"\",\"tester\":\"\",\"customFields\":{},\"testingType\":[]}")"
  echo "cycle $CYCLE — status breakdown:"
  echo "$list" | jq -r '[.data.results[].bugStatusDescriptor.name]|group_by(.)|map("  \(length)x \(.[0])")|.[]'
  # Approved (status 2), matched by id OR descriptor name in case the id field is absent,
  # and not yet exported (no bugTrackingIssueId).
  approved='select((.bugStatusId==2 or .bugStatusDescriptor.name=="Approved") and (.bugTrackingIssueId==null or .bugTrackingIssueId==""))'
  sel="$(echo "$list" | jq -r ".data.results[] | $approved | .id")"
  cnt="$(printf '%s' "$sel" | grep -c . || true)"
  echo "approved & NOT yet exported: $cnt"
  echo "$list" | jq -r ".data.results[] | $approved | \"  \(.id)  \(.subject)\""
  IDS="$(printf '%s' "$sel" | paste -sd, -)"
fi

[ -n "$IDS" ] || { echo "nothing to export."; exit 0; }
json_ids="[$IDS]"
# includeWillNotFix:false — won't-fix bugs stay in Applause only; Jira holds eng-actionable tickets.
body="{\"bugIds\":$json_ids,\"includeWillNotFix\":false,\"btsConfigId\":$BTS_CONFIG_ID}"

if [ "$GO" -ne 1 ]; then
  echo "[dry-run] would POST /api/bugs/batch/export/bts  $body"
  echo "          (re-run with --go to export)"
  exit 0
fi
echo "exporting → Jira (btsConfigId=$BTS_CONFIG_ID): $body"
curl -s "$BASE/api/bugs/batch/export/bts" -H 'content-type: application/json' \
  -H "x-xsrf-token: $APPL_XSRF" -H 'x-ajaxrequest: 1' -H 'x-utest-roles: [4]' \
  -b "appl-auth-tkn=$APPL_AUTH_TKN; XSRF-TOKEN=$APPL_XSRF" \
  --data-raw "$body" -w '\nhttp=%{http_code}\n'
