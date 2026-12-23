#!/usr/bin/env bash
# Replay Applause triage decisions via the JSON API (no UI driving).
# Auth comes from env vars (never written to disk):
#     eval "$(extract-auth.sh)"   # loads APPL_AUTH_TKN + APPL_XSRF
# Then:
#     run-applause.sh                 # dry-run (default, prints only)
#     run-applause.sh --approves-only --go
#     run-applause.sh --go            # all (rejects skipped until configured)
set -euo pipefail
BASE="https://platform.applause.com"
CYCLE_REF="$BASE/"   # referer only needs to be same-origin
# actions.tsv is cycle-specific data: look in $APPL_ACTIONS, else the current working dir
ACTIONS="${APPL_ACTIONS:-$PWD/actions.tsv}"

GO=0; ONLY=""
for a in "$@"; do
  case "$a" in
    --go) GO=1;;
    --approves-only) ONLY=approve;;
    --rejects-only)  ONLY=reject;;
    -h|--help) grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0;;
    *) echo "unknown arg: $a"; exit 2;;
  esac
done

if [[ "$GO" -eq 1 ]]; then
  : "${APPL_AUTH_TKN:?set APPL_AUTH_TKN first:  eval \"\$(extract-auth.sh)\"}"
  : "${APPL_XSRF:?set APPL_XSRF first:  eval \"\$(extract-auth.sh)\"}"
fi

# ======= REJECT CONFIG — fill in after capturing ONE reject request =======
# Confirmed approve shape: POST /api/bugs/<id>/approve {"fixWorthinessLevel":N,"willNotFix":bool}
#   level 1 = somewhat-valuable (CONFIRMED via PBRW-2444); 2 = very-valuable (ASSUMED — confirm).
# Capture a reject, then set REJECT_READY=1, REJECT_PATH, and the per-reason bodies below.
REJECT_READY=1
REJECT_PATH="reject"                 # CONFIRMED: POST /api/bugs/<id>/reject
# CONFIRMED: body = {"bugChangeReasonId":<id>,"comment":"<text>"}; id 2 = Works as Designed.
# Not Reproducible / Other ids NOT yet captured -> those rejects are skipped until filled.
reject_body() {                      # $1 = reason label -> echo the JSON body (empty = not configured)
  case "$1" in
    "Works as Designed") echo '{"bugChangeReasonId":2,"comment":"Reviewed by the Artsy team: works as designed."}';;
    "Not Reproducible")  echo '';;   # <-- reason id still unknown (will appear in /api/bugs/search once any bug is rejected Not-Reproducible)
    "Other")             echo '{"bugChangeReasonId":5,"comment":"Reviewed by the Artsy team: not treated as a bug for this release. Thanks for the report."}';;
  esac
}
# ==========================================================================

req() { # $1=id $2=path $3=body -> prints HTTP code
  curl -s -o /tmp/appl_resp.json -w '%{http_code}' -X POST "$BASE/api/bugs/$1/$2" \
    -H 'accept: application/json, text/plain, */*' \
    -H 'content-type: application/json' \
    -H 'x-ajaxrequest: 1' \
    -H 'x-utest-roles: [4]' \
    -H "x-xsrf-token: $APPL_XSRF" \
    -H "origin: $BASE" -H "referer: $CYCLE_REF" \
    -b "appl-auth-tkn=$APPL_AUTH_TKN; XSRF-TOKEN=$APPL_XSRF" \
    --data-raw "$3"
}

ok=0; fail=0; skip=0
while IFS='|' read -r id ticket type level wnf reason; do
  [[ "$id" == \#* || -z "$id" ]] && continue
  [[ -n "$ONLY" && "$type" != "$ONLY" ]] && continue
  if [[ "$type" == "approve" ]]; then
    path="approve"; body="{\"fixWorthinessLevel\":$level,\"willNotFix\":$wnf}"
  else
    if [[ "$REJECT_READY" -ne 1 ]]; then
      printf '%-10s %-7s SKIP (reject shape not captured yet)\n' "$ticket" "$type"; skip=$((skip+1)); continue
    fi
    path="$REJECT_PATH"; body="$(reject_body "$reason")"
    if [[ -z "$body" ]]; then
      printf '%-10s %-7s SKIP (%s reason-id not captured yet)\n' "$ticket" "$type" "$reason"; skip=$((skip+1)); continue
    fi
  fi
  if [[ "$GO" -eq 1 ]]; then
    code="$(req "$id" "$path" "$body")"
    label="${reason:-level=$level wnf=$wnf}"
    if [[ "$code" =~ ^2 ]]; then printf '✓ %-10s %-7s %-18s HTTP %s\n' "$ticket" "$path" "$label" "$code"; ok=$((ok+1));
    else printf '✗ %-10s %-7s %-18s HTTP %s  %s\n' "$ticket" "$path" "$label" "$code" "$(head -c 200 /tmp/appl_resp.json)"; fail=$((fail+1)); fi
  else
    printf '[dry-run] %-10s POST /api/bugs/%s/%s  %s\n' "$ticket" "$id" "$path" "$body"
  fi
done < "$ACTIONS"
[[ "$GO" -eq 1 ]] && echo "— done: $ok ok, $fail failed, $skip skipped —"
