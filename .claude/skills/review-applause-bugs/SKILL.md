---
name: review-applause-bugs
description: Review the bugs from an Applause QA cycle for an eigen release candidate. Read bugs + evidence straight from Applause's API, classify them, reproduce only the ambiguous ones on the emulator or simulator, triage (approve/reject) via the API, export the approved ones to Jira (PBRW) and label them, give an overview and a Slack message about the launch blockers. Triage only, no fixes. Use when the user says "review applause bugs", "triage the Applause cycle", "go through this Applause QA session", or pastes an Applause test cycle link.
disable-model-invocation: true
---

# Review Applause bugs

**Triage only**: no code changes, branches or PRs. Fixing the launch blockers is a separate job for later.

Still being tried out: when a step turns out wrong, fix this file in the same session.

The flow is **API-driven** and **selective about reproduction** (the slowest, flakiest part). Shape:
**Setup → A. Fetch + classify + report → B. Approve the plan → C. Reproduce only the ambiguous ones → D. Triage + export + label → Overview/Slack → Wrap up.**

## The toolkit (`scripts/`)

Reverse-engineered Applause JSON API wrappers. Full endpoint/enum reference in [`scripts/README.md`](scripts/README.md). Run them from a per-cycle working dir (e.g. `~/applause-triage/cycle-<id>/`) with the scripts on `PATH` or called by path.

| Script | Does |
|---|---|
| `extract-auth.sh` | Reads a "Copy as cURL" off the clipboard → `export APPL_AUTH_TKN/APPL_XSRF`. Token stays in env, never on disk. |
| `applause-fetch.sh <cycleId>` | List + per-bug `brief.md` + downloaded attachments (the tester's **video + screenshots**) + `index.md`. Replaces the old export-to-Jira-so-Claude-can-read step. |
| `run-applause.sh [--approves-only\|--rejects-only] [--go]` | Approve/reject via API from `actions.tsv`. Dry-run by default. |
| `export-bts.sh <cycleId> [--go]` | Batch-export the **approved** bugs to Jira (PBRW) via the native BTS integration (`btsConfigId 9592`). Dry-run by default; skips already-exported. |

**Auth:** have the developer open any Applause request in Chrome DevTools → **Copy as cURL (bash)** → then `eval "$(scripts/extract-auth.sh)"`. The JWT lasts ~24h. Never type a password. If the API is unavailable, the Applause UI (Triage Issue… / Export) is the manual fallback.

## How the work is split

Keep the main session small: it talks to the user, keeps the ledger, decides calls. Heavy work goes to subagents (Agent tool), each with a short brief and a report under ~25 lines:

| Job | Subagent | Model |
|---|---|---|
| Classify a batch of bugs from their fetched briefs (bucket, confidence, proposed call, needs-repro?) | one per batch | Opus |
| Reproduce one ambiguous bug on one device | one per bug; one per device at a time | Sonnet |
| Jira writes for the exported batch (assign, labels, comment) | one per batch | Haiku |

Give each subagent the ledger path and its bug keys so briefs/reports don't pass through the main session twice. Never paste their transcripts or big tool outputs into the main session.

## Setup

Ask in one `AskUserQuestion`:
- **Cycle:** the Applause test cycle link (the trailing number is the `cycleId`).
- **Devices:** Android emulator, iOS simulator, or both. (Android has been flaky — ANRs on heavy screens, adb dropping to `unauthorized`. Prefer iOS for cross-platform bugs.)
- **Release:** the RC branch and build. Check out the RC so Metro serves what Applause tested; stash any uncommitted changes under a clear name and tell the user. The user runs Metro; never start it yourself.

Then:
- **Auth:** developer Copies-as-cURL any Applause request; `eval "$(scripts/extract-auth.sh)"`.
- **accountId:** `atlassianUserInfo` (Jira cloudId `artsyproduct.atlassian.net`).
- **Staging check:** both devices logged in to staging (iOS: purple ring around the Dynamic Island; Android: striped status bar).
- **Launch-blocking baseline:** `git log <last-release-tag>..<RC>` to list the surfaces that changed this release. This drives which bugs are regression suspects (always reproduce those). A release that changed little means few/no launch-blockers — say so early.
- Create the ledger.

### Ledger

`~/applause-triage/<YYYY-MM-DD-HHMM>.md` holds the state, so nothing is lost if the conversation is compacted or the session dies: re-read it before each step. At the top: the cycle link + id, RC branch and build, the user's accountId, the devices (UDID / serial), the starting branch and the stash name, and the changed-surfaces list. Then one section per bug:

```
## PBRW-<N> (applause <id>): <title>
- bucket: device repro | force-webview | needs setup | not a bug | needs info
- confidence: high (skip repro) | low (reproduce) — and why
- brief: exact path, data conditions, what the report/video shows, code leads file:line
- result: reproduced | not reproduced | partly | blocked | skipped (code-confirmed); evidence paths
- call: approve <value> | approve-wont-fix | reject <reason> | needs-human-review
- jira: exported PBRW-<N> | labeled | failed (<why>)
- applause: approved <value> | rejected (<reason>) | skipped (<why>)
- left behind: <test data on staging, device settings>
```

The fetch already gives the Applause `id`, `bugTrackingIssueId`, subject, expected/actual, severity, `numberOfReproducers`, and attachments — pull from there, don't parse community-issue links.

## A. Fetch + classify + report

1. `applause-fetch.sh <cycleId>` → local briefs + evidence. Skim `index.md`.
2. Classify each bug (batch subagents reading the briefs + attachments): bucket, a **proposed call**, and **whether it needs a device repro** — using the heuristics below. Write into the ledger.
3. Emit an **initial report**: proposed approve/reject per bug (grouped), the launch-blocking suspects, and the **reproduce-subset** (the low-confidence ones), with a count and rough time estimate.

### Skip reproduction (high confidence — code/report is enough)
- **Code-confirmed structural cause** — deterministic root cause pinned in code (missing `BackHandler`, `percent*100` unrounded, fixed-height `Box` clipping a `ScrollView`, wrong GraphQL field/editionSetID). A device adds ~nothing.
- **Not-a-bug by design** — gated native module (View-in-Room is iOS-only), expected backend behavior.
- **force-webview** — the defect lives in an artsy.net / Exchange webview (`webViewRoute`s in `src/app/Navigation/routes.tsx`: checkout `/orders/:orderID`, address/shipping forms, live-auction bidding, conditions-of-sale). Route to web; don't repro. (If the defect is in eigen's *route config* — e.g. a missing `mimicBrowserBackButton` — it's an app bug, keep it.)
- **Strong Applause signal** — tester marked Reproduced, `numberOfReproducers > 0`, reproduced on **staging *and* prod**, and a video exists. The report is the evidence.
- **needs-setup / staging-data** — can't repro without data we lack. Label and move on (`staging-data-issue`, not `not-reproducible`).

### Always reproduce (worth the device time)
- **Launch-blocking suspects** — anything touching a surface that changed this release (the `git log` baseline). This is the whole point of pre-release triage; never skip these.
- **Ambiguous / conflicting** — Applause "Reproducible: No" but the report looks real; our code read is uncertain; or the repro is only partial (trigger path unclear).
- **High severity + uncertain** — crashes, data loss, checkout/bid blockers.
- **Behavior-dependent functional bugs** — routing, stale Relay cache, filter correctness, input validation — where code alone can't confirm it fires.

## B. Approve the plan

Show the initial report and **wait for the developer** to confirm the proposed calls and the reproduce-subset (they may move bugs in or out). Only then spend device time. This is the gate that keeps reproduction scoped to ~10–15 bugs instead of all of them.

Get the user's OK before anything you can't undo on staging. Bids/offers need explicit OK (one blanket OK or per-bid). Use only fake data and the Stripe test card 4242. Reset any device settings you change (font scale, bold text, dark mode, keyboard).

## C. Reproduce the ambiguous subset

Only the bugs flagged `low confidence` in Phase B. One reproducing subagent per bug; one per device at a time (iOS and Android can run in parallel).

### Reproducing (brief for the subagent)
- Use only the device you're given. Never start, stop or reload Metro if another subagent shares it. Don't clear app data (it logs out of staging). Don't close device sessions you didn't open.
- Read the code path first and form a hypothesis before tapping around. At most ~3 attempts per platform.
- Drive with `agent-device` (one session per device, `--platform ios|android` on every command). Deep links: `agent-device open "artsy://<path>" --platform …`.
- The iOS AX snapshot and Android `uiautomator dump` miss most RN rows: take tap targets from downscaled screenshots (`--scale 0.33`).
- The tester's own evidence is already downloaded (`cycle-<id>/<PBRW>/attachments/`): watch the `.mp4` and view the screenshots before driving — often faster than re-deriving the path. Tile a video: `ffmpeg -i in.mp4 -vf fps=10,scale=240:-2,tile=6x3 sheet.png`.
- Clean up test data created on staging, or say exactly what's left.
- Report: REPRODUCED / NOT REPRODUCED / PARTLY / BLOCKED, steps, what was seen, evidence paths, suspected root cause with file:line, and confidence.

### Device gotchas
- `artsy://dev-menu` opens the Artsy dev menu (dev tools, feature flags, "Hide all onboarding popovers").
- The dev warning toast at the bottom can cover buttons: dismiss it. Red screen: `agent-device react-native dismiss-overlay --platform …`.
- First deep link on a simulator can stop at an "Open in Artsy?" prompt: `agent-device alert accept --platform ios`.
- agent-device can't do a held iOS edge swipe; swipe-back bugs need the user to do it by hand.
- **Android is flaky:** heavy screens (e.g. Discover Daily) ANR; a killed app can hang on splash reloading the bundle; adb can drop to `unauthorized` (recover: re-accept the RSA prompt / cold boot). If it won't recover in ~2 tries, mark BLOCKED and fall back to code evidence or iOS.
- Android soft keyboard may be the headless test IME: `adb shell settings get secure default_input_method`; switch to Gboard with `adb shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME`.

## D. Triage + export + label

1. Build `actions.tsv` from the confirmed calls (`applause_id|PBRW|type|level|willnotfix|reason`), then `run-applause.sh` (dry-run → `--go`) to approve/reject via the API.
   - Approve: `fixWorthinessLevel` 1=somewhat, 2=very valuable; won't-fix = `willNotFix:true`.
   - Reject reason ids: 2=Works as designed, 5=Other (comment required). Not-Reproducible/Duplicate ids aren't captured yet — they appear in `applause-fetch.sh`'s `_enums.txt` once used.
2. `export-bts.sh <cycleId> --go` → creates PBRW tickets for the **approved** subset only (native BTS export). Jira then holds only the eng-actionable bugs.
3. **Jira writes** (Haiku subagent) for the exported tickets: assign to the user, add labels, post the triage comment.

### Jira writes (brief for the subagent)
- **Assign:** `fields: {"assignee": {"accountId": "<id>"}}`. Read the current assignee first; if someone else has it, don't reassign, report it.
- **Labels:** `update: {"labels": [{"add": …}]}` is silently ignored by `editJiraIssue`. Read current labels, then send `fields: {"labels": [<current + new, no duplicates>]}`. Re-read once on the first ticket to confirm they stuck.
- **Comments:** post the text from the ledger verbatim.
- Don't change Jira statuses during triage.

## Labels

| Kind | Labels |
|---|---|
| Result | `reproducible`, `not-reproducible`, `staging-data-issue`, `force-webview`, `needs-setup`, `not-a-bug`, `needs-info`, plus `tablet` if it only happens on a tablet |
| Applause evaluation | `approve` with `somewhat-valuable`, `very-valuable` or `exceptionally-valuable`; or `approve-wont-fix`, `reject` or `request-more-info` |
| `launch-blocking` | A bug in a **new surface or one under development**, or a **regression caused by our changes for this release** (the `git log` baseline). Old bugs in untouched code are not launch-blocking, however bad. |
| `needs-human-review` | Inconclusive: not reproduced but the report looks real, only partly reproduced, needs a device/setup we don't have, or only the video can settle it. The comment must say why and what to check. |

Don't add `pbrw-mobile-bug-sweep`: that label makes the PBRW fix sweep skip the ticket.

Comment: `**Applause triage (RC <version>, <device/method>)**: <result>. <what was tried, root cause file:line if known>. <why it needs human review, if it does>. Labels: <added>`

## Overview and Slack message

1. **Totals by result**
2. **Launch-blocking:** Jira link, Applause ID, one-line title (ideally none)
3. **Needs human review:** Jira link and what to check, launch-blocking ones first
4. **Left behind:** on staging (bids, orders, registrations) and on the device

Then a pasteable Slack message in a code block. Use plain URLs — `<url|text>` doesn't render when pasted:
```
These are the launch-blocking bugs we found in the Applause <platform> <version> regression cycle:

• PBRW-XXXX: <one-line description> – https://artsyproduct.atlassian.net/browse/PBRW-XXXX

Still under review: PBRW-YYYY, …
```
If there are none, say so plainly and list the notable reproduced bugs + the needs-human-review set.

## Wrap up

- Close the device sessions you opened, and no others.
- Restore Gboard.
- Check out the starting branch and pop your stash (skip if you were already on the RC).
- Note what's left behind on staging (bids, orders, follows, alerts) and any `needs-human-review` the developer still owns.
- Mark the ledger done.
