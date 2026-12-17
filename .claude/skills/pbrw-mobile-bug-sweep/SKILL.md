---
name: pbrw-mobile-bug-sweep
description: Triage eigen bugs on the PBRW Jira board (Applause and internal mobile QA reports), reproduce them on the local simulator and emulator, fix them and open draft PRs with before/after evidence, then move the Jira tickets. Use when the user asks to "sweep PBRW", "fix N PBRW bugs", "fix 5 more", or names PBRW ticket keys to reproduce and fix. For triage-only review of an Applause QA cycle, use review-applause-bugs instead.
disable-model-invocation: true
---

# PBRW Mobile Bug Sweep

Run it from the root of the eigen checkout (`~/Artsy/eigen`). Scripts live in `.claude/skills/pbrw-mobile-bug-sweep/scripts/`; the agents in `.claude/agents/pbrw-*.md`. All paths below are relative to the eigen checkout.

Arguments: how many tickets (default 5) and/or specific `PBRW-XXXX` keys, or `resume` to carry on with an unfinished batch from the ledger (see below). One batch per fresh session. The `pbrw-mobile-bug-sweep` Jira labels mark what earlier sweeps decided, so they're skipped, whoever runs the next sweep.

## How this skill spends tokens

The main session is the **orchestrator** (it runs on the session's model, normally Opus). It only reviews the shortlist with the user, picks models, spawns agents and keeps the ledger up to date. It never reads Jira descriptions, Notion pages or QA videos itself. Everything heavy runs in a subagent with a fresh context that is thrown away afterwards:

| Step                                   | Who                                                                             | Model                                      |
| -------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------ |
| Preflight                              | `.claude/skills/pbrw-mobile-bug-sweep/scripts/preflight.sh`                     | none                                       |
| Triage, QA-video reading, briefs       | `pbrw-triage` agent                                                             | Opus                                       |
| Shortlist review, model choice, ledger | orchestrator                                                                    | session model                              |
| Reproduce one ticket                   | `pbrw-reproducer` agent                                                         | Sonnet                                     |
| Fix one ticket                         | `pbrw-fixer` agent                                                              | Sonnet or Opus, chosen per ticket (step 5) |
| Jira writes                            | `pbrw-jira` agent                                                               | Haiku                                      |
| PR media upload                        | `.claude/skills/pbrw-mobile-bug-sweep/scripts/fill_pr_media.py` (`gh --attach`) | none                                       |

Rules that keep cost down (all learned the hard way):

- Subagent reports stay under ~25 lines. Never paste their transcripts or big tool outputs into the main session.
- Screenshots are downscaled before reading (`magick in.png -resize 33% small.png`). Prefer text (logs, dumps) where it works.
- Jira writes return ~3k tokens each (no response trimming on edits), so they always go through `pbrw-jira`, batched.
- Never `yarn test --findRelatedTests`: through GlobalStore it pulls in most of the suite, never finishes and overloads the laptop. Run the touched test files with `--maxWorkers=2`.

## Ledger

Each batch's state lives in a ledger file, `~/Artsy/pbrw-evidence/batch-<YYYY-MM-DD-HHMM>.md`, so nothing is lost to auto-compaction or a session that dies. `pbrw-triage` creates it; after that the orchestrator updates it as each step finishes, before saying anything else. Agents read their ticket's section from it, so briefs and reports don't pass through the orchestrator's context twice. One section per ticket:

```
## PBRW-<N>: <title>
- status: picked | reproduced | not reproduced | blocked | fixing | fixed | fix failed (<why>) | media done | jira done | skipped (<why>)
- platform / device / session: ios, <IOS_UDID>, pbrw-ios
- brief: <the reproducer brief: exact path, data conditions, what the QA video shows, code leads>
- repro: <reproducer report, as returned: steps, root cause file:line, confidence, evidence paths>
- fixer model: sonnet | opus (<why>)
- branch / PR: <branch>, <PR URL>, labels: experimental, pbrw-mobile-bug-sweep
- notes: <anything left behind on staging or the device>
```

At the top, keep the batch-level facts a resumed session needs: the user's accountId, the gh handle, the device UDID and serial, the branch the main checkout was on at the start, and the tickets dropped in triage and why.

**Don't stop for context.** The heavy reading happens in subagents, so the orchestrator's context stays small and the sweep runs straight through. Never pause for, or suggest, a `/clear`. If the conversation gets auto-compacted, re-read the ledger before the next step: the ledger is the source of truth, not your memory of the conversation.

**`resume`** (when a session died or was closed in the middle of a batch): read the newest `batch-*.md` that still has unfinished tickets, and say where it stands in one line. Rerun only the Metro and device lines of preflight. Then continue from the first unfinished step: reproduce the `picked` tickets, fix the `reproduced` ones one at a time, then media, Jira and wrap-up. Never redo triage or re-read QA evidence the ledger already summarises. A ticket left at `fixing` means the session ended in the middle of a fix. Before anything else, check `git status`, `git branch --list '*PBRW-<N>*'` and `gh pr list --head <branch>`. Record the PR if there is one; otherwise ask the user whether to continue the half-done branch or start the fix again.

## 0. Preflight

Run `.claude/skills/pbrw-mobile-bug-sweep/scripts/preflight.sh`. It only checks; it never starts or builds anything. Fix what it reports, or ask the user:
- **Both devices are required.** An iOS simulator AND an Android emulator must be booted at the same time, each with the app installed. If either is missing, stop: tell the user "this skill needs both an iOS simulator and an Android emulator running", say which one is missing, and wait for them to start it and re-run preflight. Never start a sweep, or triage, with one device only.

- **Metro down** → ask the user to run `yarn start` in their own terminal. Never start Metro yourself; reset the cache only if something looks stale.
- **App not installed / native code changed on main since the last build** → offer `yarn ios` / `yarn android:cached` in the background while triage runs. Otherwise JS reloads are enough.
- **Stale agent-device session holding the simulator** → show its last activity and ask before closing it (`agent-device close --session "<address>"`).
- **Heavy jest/tsc processes already running** → ask before starting.
- Once per batch, take one downscaled screenshot per device to confirm both are logged into **staging** (purple ring around the Dynamic Island on iOS).

## 1. Triage (no device): `pbrw-triage`, job SHORTLIST

Get the user's accountId once from `atlassianUserInfo`, then spawn `pbrw-triage` with the job, the count or keys, the accountId and the new ledger path. It does steps 1–3 below, writes a Jira write plan into the ledger, and returns the ranked candidates with a one-line plan per ticket. Step 4 is yours.

When the user names keys, triage fetches exactly those tickets instead of running the query. It never drops a named ticket for being labelled, assigned to someone else or not in To Do; it notes the fact in the plan for the user to decide.

1. Query open eigen tickets (cloudId `artsyproduct.atlassian.net`):
   `project = PBRW AND status = "To Do" AND (labels in (mobile, eigen) OR reporter = 5a68a5c00645002e2794c344) AND summary !~ "energy" AND (assignee is EMPTY OR assignee = currentUser()) AND (labels is EMPTY OR labels not in (pbrw-mobile-bug-sweep, pbrw-mobile-bug-sweep-needs-setup, pbrw-mobile-bug-sweep-needs-info)) ORDER BY priority DESC, created DESC` with fields `summary, priority, labels, created`.
2. Drop by title first:
   - **Web views.** Check `src/app/Navigation/routes.tsx` for `webViewRoute`. Checkout and address forms (`/orders/:orderID`) and live auctions are artsy.net, so Force bugs.
   - **Setups we don't have:** iPad, Google/Facebook/Instagram login or sharing, push notifications, live sales, data staging lacks.
   - **Already being worked on:** an open PR that mentions the key (`gh pr list --state open --search "PBRW-<N>"`) or a branch for it (`git ls-remote origin '*PBRW-<N>*'`). Check this for the shortlist only.
   - **Feature requests / "not a bug"**, intermittent "hard to reproduce" reports, code rewritten since the report (`git log` on the file).
3. For the ~2× shortlist, **fetch the descriptions** (`fields: ["description"]`). Applause tickets have steps and environment; internal QA tickets only link to a Notion card. Several picks only fall out at this point.
4. Show the user the shortlist and the write plan as one table (`PICK` / `LATER` / `SKIP`, key, platform, title, labels, whether there's a comment) for information. Don't wait for approval: spawn one `pbrw-jira` call with the ledger path right away, and it applies the write plan section. Carry on to step 2 while it runs.

### What triage writes back to Jira

Triage reads every shortlisted ticket anyway, so it records what it found. That way the next sweep, by anyone, doesn't read the same ticket again. The `pbrw-mobile-bug-sweep` labels are what later sweeps skip.

| Finding                                                         | Labels added                                                                        | Comment                                 | Assign   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------- | -------- |
| `PICK`: eigen app bug, picked this batch                        | `mobile`, `eigen` now; `pbrw-mobile-bug-sweep` once it has an outcome (step 6 or 7) | none (the PR comment comes in step 6)   | the user |
| `LATER`: eigen app bug, not picked this batch                   | `mobile`, `eigen` only, so it comes back next sweep                                 | none                                    | no       |
| `SKIP`: web view, checkout or live auction (artsy.net)          | `force`, `pbrw-mobile-bug-sweep`                                                    | where it lives and why it's a Force fix | no       |
| `SKIP`: needs a setup we don't have (iPad, social login, push…) | `mobile`, `eigen`, `pbrw-mobile-bug-sweep-needs-setup`                              | what's missing                          | no       |
| `SKIP`: not a bug or a feature request                          | `pbrw-mobile-bug-sweep`                                                             | one line on why                         | no       |
| `SKIP`: not clear enough to act on                              | `pbrw-mobile-bug-sweep-needs-info`                                                  | what's missing                          | no       |

- Never change the status of a `SKIP` ticket or remove anyone's labels. Team labels (`onyx`, `diamond`…) stay as they are; the comment can suggest a team.
- Comment only when triage learned something the title doesn't say: a route, a file, a missing condition. Start each comment with `**Automated triage (pbrw-mobile-bug-sweep)**:`, and end it with the labels added.
- A title-only drop (for example "iPad" in the title) gets labels without a comment.
- A picked ticket only gets `pbrw-mobile-bug-sweep` once it has an outcome: a PR (step 6) or not reproduced (step 7). If its fix fails, it stays assigned to the user without the label, so their next sweep picks it up again.
- To bring a ticket back into the sweep, remove its `pbrw-mobile-bug-sweep…` label.

## 2. Read the QA evidence before reproducing: `pbrw-triage`, job BRIEFS

Spawn it with the picked keys and the ledger path. It does the steps below and writes the briefs into the ledger.

Titles alone are not enough: in the trial, both misses were tickets whose real steps (city, gesture, list size, a sold artwork) were only in the QA video.

- **Internal QA (Notion card):** `notion-fetch` the card URL from the description → `notion-get-file-download-urls` for each `notion-file-block://` video/image → `.claude/skills/pbrw-mobile-bug-sweep/scripts/qa_video_sheet.sh '<signed url>' ~/Artsy/pbrw-evidence/qa<N>` (the URL expires in 5 minutes, so run it right away). Read only the resulting `sheet.png`.
- **Applause:** the description has steps; attachment links may need a login. Try the video link with the same script; skip if it isn't downloadable.
- Write down per ticket: platform, exact path through the app, data conditions (list size, item state, city), and the moment the bug shows. This goes into the reproducer brief. Write the brief into the ticket's ledger section.

## 3. Reproduce — `pbrw-reproducer` (Sonnet)

Spawn one `pbrw-reproducer` agent per ticket. Give it the ledger path and the key (its brief is that ticket's section), its device and session, and the evidence file name, `pbrw<N>_<ios|android>_before.<mp4|png>`, so the two platforms never overwrite each other.

- One reproducer per device can run in parallel (one on the iOS simulator, one on the Android emulator). Tell each which device and `agent-device` session is theirs (`pbrw-ios` with the `IOS_UDID`, `pbrw-android` with the serial). Neither may reload Metro while the other runs.
- Default platform is the one in the report; try the other only if the code suggests a platform difference.
- After a miss, check whether the brief was missing a condition from the video before trying again. Don't retry blind.

## 4. Choose the fixer model per ticket

Decide from the reproducer's root cause:

- **Sonnet:** the fix is local: a prop, style, layout, copy, a missing guard, one or two files, root cause already pinned.
- **Opus:** Relay store/connections/updaters/fetch policies, navigation state, async ordering or races, anything spanning several write paths, native/platform code, or a root cause that's still a hypothesis.

Trial evidence (2026-12-01, blind review): on a one-prop fix Sonnet scored 8/10 and Opus 7/10 for about the same tokens. On a Relay staleness bug Opus scored 8/10 and Sonnet 4/10: Sonnet's `store-and-network` fix missed a stale screen still mounted further back in the navigation stack and doubled the route's prefetch.

## 5. Fix — `pbrw-fixer` (model from step 4)

**Run fixers one at a time** on the user's laptop: two fixers' tsc and jest runs overloaded it. Each fixer works in the main checkout (Metro serves the main checkout, so that's where device verification happens):

1. The orchestrator sets the ticket to `fixing` in the ledger, checks the main checkout is clean and tells the fixer the branch name `<gh-handle>/PBRW-<N>-<slug>`, where `<gh-handle>` is the user's GitHub login (`gh api user -q .login`, look it up once per batch) (from latest `origin/main`).
2. The fixer makes the fix and a test that fails without it, runs the checks, verifies on the device the reproducer used, records the after evidence, commits `fix(PBRW-<N>): <what users now see>` and opens the draft PR.
3. Give it the ledger path and the key. The ticket's section holds the reproducer's full report (steps, root cause, evidence names), so it doesn't re-investigate.
4. When it reports back, record the model, branch and PR in the ledger. On `NO PR`, set `fix failed` with the reason and move on; don't retry with another model unless the user asks. On `NEEDS NATIVE BUILD`, ask the user to run `yarn ios` / `yarn android` and then spawn the fixer again on the same branch.

For model comparisons or parallel fixing on a bigger machine, use `.claude/skills/pbrw-mobile-bug-sweep/scripts/worktree_setup.sh` (isolated worktrees from `origin/main`). Metro doesn't serve worktrees, so their fixes need the branch checked out in the main checkout for device verification.

## 6. PR media and Jira (batched at the end)

- **Media:** eigen is public, so first confirm with the user that no image shows personal data (profile, orders, addresses, inquiries). Then, for each PR, run `.claude/skills/pbrw-mobile-bug-sweep/scripts/fill_pr_media.py <PR> ~/Artsy/pbrw-evidence`. No agent or browser is needed.

  - It uploads every file the body's `_video:` / `_screenshot:` placeholders name with `gh pr edit --attach` (gh 2.99+), and puts each one in its table cell as a sized `<video>`/`<img>`.
  - gh only rewrites Markdown references to uploaded URLs, never HTML tags, so the script edits the body twice: Markdown links first, then tags.
  - A file that's missing or fails to upload stays as placeholder text, and the script exits non-zero.
  - Uploading needs write access to artsy/eigen.

- **Jira:** one `pbrw-jira` call for the batch: move PR tickets to In Review (31) with a comment linking the PR, and add the `pbrw-mobile-bug-sweep` label. Tickets already marked `jira done` in the ledger are left out, so a resumed run doesn't comment twice.

## 7. Wrap up

Report a table: ticket → result → PR → model used → one-line fix. List not-reproduced and skipped tickets with reasons. Not-reproduced tickets always get, via `pbrw-jira`, the comment "Not reproducible on <build/platforms>: <what was tried>" and the `pbrw-mobile-bug-sweep` label. **Ask** before also closing them (Closed, 51). Check out the branch the main checkout started on (from the ledger), so Metro serves it again. Close the device sessions (`agent-device close --session pbrw-ios`, and the same for `pbrw-android`). Note anything left behind (test data on staging, dev toggles changed). Update your memory notes with the batch, and mark the ledger done.

## Gotchas

**Devices**

- All device work goes through `agent-device` (screenshots, taps, deep links and `record start/stop`); the agents have the commands. Sessions are `pbrw-ios` and `pbrw-android`; the fixer reuses the reproducer's. Pass `--udid`/`--serial` when several devices are booted.
- agent-device can't do a held iOS interactive edge swipe (`swipe` rejects x=0, `gesture swipe left-edge` is a fling). Bugs on the swipe-back gesture need the user to do the swipe by hand, or a Simulator-level drag.
- The iOS accessibility snapshot and Android `uiautomator dump` miss most RN rows and buttons, so tap targets come from downscaled screenshots.
- Recordings only get frames when the screen changes, so start `record start` right before the action.
- **Android soft keyboard:** the default IME may be agent-device's headless helper. Check it with `adb shell settings get secure default_input_method`, switch with `adb shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME`, and restore it after.
- Ask before granting device permissions; declining a location prompt is fine.

**App navigation**

- `dev-menu` deep link opens the Artsy dev menu (Dev tools, feature flags, "Clear Progressive Onboarding progress").
- Popover tickets: check the dev toggle "Hide all onboarding popovers" (`DTHideAllOnboardingPopovers`) first.
- The dev warning toast at the bottom covers buttons. Dismiss it.
- City Guide: the entry deep link is `city-guide`. `city-guide/<city>` opens the Play Store on Android. Per-city screens like `city-guide/<city>/itineraries` work. The "Opening soon" list deep link renders empty, so go through the rail.
- My Collection add flow: `my-collection/artworks/new`.
- `favorites` can take ~10 s to render.
- Staging data is thin: e.g. only 5 "Opening soon" shows, and 0 saved works on the test account. Note when a ticket needs more data than staging has.

**Code and checks**

- In Relay tests, missing variables are sent as `null`, not `undefined`. Always `await fireEvent.press`: an unawaited press leaves the mock environment dirty for later tests.
- iOS `alwaysPresentModally` routes cover sheets and overlays presented from the app root. Use `FullWindowOverlay` from react-native-screens.
- The `claude-review` workflow skips with "Workflow validation failed" when the branch's workflow file differs from main's. Rebase onto main.
- Yarn 4 rejects `-s`. In zsh, quote globs such as `--include='*.tsx'`.
- If detect-secrets fails because `.secrets.baseline` line numbers moved, `git add .secrets.baseline` and commit again.
