# Applause triage toolkit (reverse-engineered API)

Lets us run an Applause QA-cycle triage **without** the native export-to-Jira step:
read bugs + evidence straight from Applause, triage via API, and create Jira tickets
only for the approved/reproduced subset.

## Auth

All calls use the logged-in Chrome session's auth, grabbed from a "Copy as cURL":

- Cookie `appl-auth-tkn` = Keycloak JWT (~24h TTL)
- Cookie `XSRF-TOKEN` must equal header `x-xsrf-token` (double-submit; writes only)
- Writes also send `x-ajaxrequest: 1` and `x-utest-roles: [4]`
  Load into the shell (nothing written to disk):

```
eval "$(extract-auth.sh)"   # reads clipboard cURL -> APPL_AUTH_TKN + APPL_XSRF
```

## API endpoints (base https://platform.applause.com)

| Purpose              | Method | Path                                                                           | Body                                                                                    |
| -------------------- | ------ | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------ |
| List cycle bugs      | POST   | `/api/bugs/search`                                                             | `{"testCycleId":<id>,"pageNumber":1,"pageSize":500, ...filters...}` → `.data.results[]` |
| Bug detail           | GET    | `/api/community-bugs/<id>/details`                                             | → `.data` (subject, expectedResult, result, attachments[], environments, ...)           |
| Attachment           | GET    | `.data.attachments[].storageUrl` (e.g. `/services/links/v1/internal/<n>?.mp4`) | cookie-auth; is the tester's video/screenshots                                          |
| Approve              | POST   | `/api/bugs/<id>/approve`                                                       | `{"fixWorthinessLevel":<1                                                               | 2>,"willNotFix":<bool>}` |
| Reject               | POST   | `/api/bugs/<id>/reject`                                                        | `{"bugChangeReasonId":<id>,"comment":"<text>"}`                                         |
| Export to Jira (BTS) | POST   | `/api/bugs/batch/export/bts`                                                   | `{"bugIds":[...],"includeWillNotFix":false,"btsConfigId":9592}`                         |

`btsConfigId:9592` = Artsy's configured Jira (PBRW) integration. Batch call — pass all approved ids at once. Creates PBRW tickets via the native integration (proper field mapping/attachments/linkage).

`id` (e.g. 7344226) is the Applause/community bug id used by approve/reject/detail.
The list also carries `bugTrackingIssueId` (e.g. "PBRW-2447") — direct Applause↔Jira mapping.

## Enums (decoded from a triaged cycle)

- **fixWorthinessLevel**: 0=No Selection, 1=somewhat valuable, 2=very valuable (3=exceptionally, unconfirmed)
- **bugChangeReasonId** (reject reason): 2=Works as designed, 5=Other, **Not Reproducible / Duplicate ids still unknown** — they appear in `/api/bugs/search` results as soon as any bug is rejected with them (see `_enums.txt` after a fetch)
- **bugStatus**: 1=New, 2=Approved, 3=Rejected, 11=Pending Approval

## Scripts

- `extract-auth.sh` — clipboard cURL → `export APPL_AUTH_TKN/APPL_XSRF` (token stays in env only)
- `applause-fetch.sh <cycleId> [outDir] [maxBugs]` — list + per-bug `brief.md` + downloaded `attachments/`, plus `index.md` and `_enums.txt`. VALIDATED.
- `run-applause.sh [--approves-only|--rejects-only] [--go]` — replays `actions.tsv` (approve/reject). Dry-run default. WAD+Other wired; Not-Reproducible pending its id.
- `export-bts.sh <cycle> [--go]` — batch-export the Approved-and-not-yet-exported bugs to Jira (PBRW) via the native BTS integration. Dry-run default. Validated (selection logic).
- `actions.tsv` — one cycle's decisions: `applause_id|PBRW|type|level|willnotfix|reason`

## New pipeline (vs old export-everything flow) — all Applause-API-driven

1. `applause-fetch.sh <cycle>` → local briefs + evidence (replaces Jira-export-for-reading)
2. reproduce on device (agents read briefs + watch the tester mp4 / screenshots)
3. build approve/reject decisions → `actions.tsv`
4. `run-applause.sh --go` → triage in Applause via API
5. `export-bts.sh <cycle> --go` → create PBRW tickets for the approved subset (won't-fix excluded), plus `--ids` for the force-webview / needs-human-review bugs so real bugs aren't dropped
6. (optional) label/comment those PBRW tickets with repro results via the Jira MCP

## TODO to make it fully turnkey

- Capture the "Not Reproducible" (and "Duplicate") bugChangeReasonId once used (auto-surfaces in `_enums.txt`)
- Confirm fixWorthinessLevel 3 = exceptionally valuable
