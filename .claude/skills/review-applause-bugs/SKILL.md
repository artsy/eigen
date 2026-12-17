---
name: review-applause-bugs
description: Review the bugs from an Applause QA cycle for an eigen release candidate. Get them into Jira (the developer exports them, or Claude does it in Chrome), reproduce each one on the emulator or simulator, label, assign and comment in Jira, give an overview and a Slack message about the launch blockers, and finally triage them in Applause once the developer approves. Triage only, no fixes. Use when the user says "review applause bugs", "triage the Applause cycle", "go through this Applause QA session", or pastes an Applause test cycle link.
disable-model-invocation: true
---

# Review Applause bugs

**Triage only**: no code changes, branches or PRs. Fixing the launch blockers is a separate job for later.

Still being tried out: when a step turns out wrong, fix this file in the same session.

## How the work is split

Keep the main session small: it talks to the user, keeps the ledger and decides labels. The heavy work goes to subagents (Agent tool), each with a short brief and a report under ~25 lines:

| Job | Subagent | Model |
|---|---|---|
| Read the tickets, write a brief and bucket per ticket into the ledger | one per batch of 3 | Opus |
| Reproduce one ticket on one device | one per ticket; one per device can run at the same time | Sonnet |
| Jira writes for a batch (assign, labels, comment) | one per batch | Haiku |

Give each subagent the ledger path and its ticket keys, so briefs and reports don't pass through the main session twice. Never paste their transcripts or big tool outputs into the main session.

## 1. Setup: ask first

Ask in one `AskUserQuestion`:
- **Export:** will the developer export the Applause issues to Jira, or should Claude do it in Chrome? Either way, ask for the **Applause test cycle link**.
- **Devices:** Android emulator, iOS simulator, or both.
- **Release:** the RC branch and build. Check out the RC branch so Metro serves what Applause tested. Stash any uncommitted changes under a clear name, and tell the user.

**The developer exports:** wait until they say it's done, then get the key range from them, or with `project = PBRW AND created >= -1d`.

**Claude exports:** open the cycle in Chrome and use the issues list's **Export** action to send the issues to Jira. Confirm the count with the user first. Never type a password. These steps haven't been tried yet: write the clicks down here once they work.

Then:
- Get the user's accountId from `atlassianUserInfo` (Jira cloudId `artsyproduct.atlassian.net`).
- Create the ledger (below).
- Check that the devices are logged in to **staging** (purple ring around the Dynamic Island on iOS). The user runs Metro; never start it yourself.

### Ledger

`~/applause-triage/<YYYY-MM-DD-HHMM>.md` holds the state, so nothing is lost if the conversation is compacted or the session dies: re-read it before each step. At the top: the cycle link, RC branch and build, the user's accountId, the devices (UDID / serial), the starting branch and the stash name. Then one section per ticket:

```
## PBRW-<N>: <title>
- applause id: <from the description's community-issues/<id> link>
- bucket: device repro | force-webview | needs setup | not a bug | needs info
- brief: exact path through the app, data conditions, what the report/video shows, code leads
- result: reproduced | not reproduced | partly | blocked (<why>); steps, root cause file:line, evidence paths
- labels / comment: <what goes to Jira>
- jira: done | failed (<why>)
- applause: approved <value> | rejected (<reason>) | skipped (<why>)
- left behind: <test data on staging, device settings>
```

## 2. Triage in batches of 3

The reading subagent reads the tickets (description, steps, environment; the attachments when they can be opened) and writes a brief and a bucket for each into the ledger:
- **device repro**
- **force-webview:** checkout, address forms and live auctions are `webViewRoute`s in `src/app/Navigation/routes.tsx`, so they're artsy.net bugs.
- **needs setup**
- **not a bug**
- **needs info**

Try every ticket on a device anyway.

Then, 3 tickets at a time:
1. Run a reproducing subagent on each.
2. Write the result to the ledger.
3. Use one Jira subagent call to assign the tickets to the user, add the labels and comment.
4. Post a one-line checkpoint per ticket, then carry on.

Get the user's OK before anything you can't undo on staging. Bids need one OK each. Use only fake data and the Stripe test card 4242. Reset the device settings you change (font scale, bold text, dark mode, keyboard).

### Reproducing (brief for the subagent)

- Use only the device you're given. Never start, stop or reload Metro if another subagent shares it. Don't clear app data (it logs out of staging). Don't close device sessions you didn't open.
- Read the code path first and form a hypothesis before tapping around. At most ~3 attempts per platform.
- Drive the app with `agent-device` (or `.claude/skills/screenshots/scripts/sim.sh`), with one session per device and `--session <name>` on every command. Deep links: `agent-device open "artsy://<path>"`.
- The iOS accessibility snapshot and Android `uiautomator dump` miss most RN rows and buttons: take tap targets from downscaled screenshots (`--scale 0.33`).
- Record evidence with `agent-device record start <file.mp4>` right before the steps and `record stop` right after. To read a recording, tile frames: `ffmpeg -i in.mp4 -vf fps=10,scale=240:-2,tile=6x3 sheet.png`.
- Clean up test data created on staging, or say exactly what's left.
- Report: REPRODUCED / NOT REPRODUCED / PARTLY / BLOCKED, the steps, what was seen, evidence paths, a suspected root cause with file:line, and how sure it is.

### Device gotchas

- The `dev-menu` deep link opens the Artsy dev menu (dev tools, feature flags, "Hide all onboarding popovers").
- The dev warning toast at the bottom can cover buttons: dismiss it. A red screen: `agent-device react-native dismiss-overlay`.
- The first deep link on a simulator can stop at an "Open in Artsy?" prompt: `agent-device alert accept`.
- agent-device can't do a held iOS edge swipe; swipe-back bugs need the user to do it by hand.
- Android soft keyboard: the default IME may be agent-device's headless one. Check it with `adb shell settings get secure default_input_method` and switch to Gboard with `adb shell ime set com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME`.
- Staging data is thin. When a bug needs data staging doesn't have, label it `staging-data-issue` rather than `not-reproducible`.

### Jira writes (brief for the subagent)

- **Assign:** `fields: {"assignee": {"accountId": "<id>"}}`. Read the current assignee first; if someone else has the ticket, don't reassign it, report it.
- **Labels:** `update: {"labels": [{"add": …}]}` is silently ignored by `editJiraIssue`. Read the current labels, then send `fields: {"labels": [<current + new, no duplicates>]}`. Re-read once on the first ticket to confirm they stuck.
- **Comments:** post the text from the ledger verbatim.
- Don't change Jira statuses during triage.

## 3. Labels

| Kind | Labels |
|---|---|
| Result | `reproducible`, `not-reproducible`, `staging-data-issue`, `force-webview`, `needs-setup`, `not-a-bug`, `needs-info`, plus `tablet` if it only happens on a tablet |
| Applause evaluation | `approve` with `somewhat-valuable`, `very-valuable` or `exceptionally-valuable`; or `approve-wont-fix`, `reject` or `request-more-info` |
| `launch-blocking` | A bug in a **new surface or one under development**, or a **regression caused by our changes for this release**. Check with `git log` between the last release tag and the RC. Old bugs in untouched code are not launch-blocking, however bad. |
| `needs-human-review` | Inconclusive: not reproduced but the report looks real, only partly reproduced, needs a device or setup we don't have, or only the video can settle it. The comment must say why and what to check. |

Don't add `pbrw-mobile-bug-sweep`: that label makes the PBRW fix sweep skip the ticket.

Comment: `**Applause triage (RC <version>, <device>)**: <result>. <what was tried, root cause file:line if known>. <why it needs human review, if it does>. Labels: <added>`

## 4. Overview and Slack message (Jira done)

1. **Totals by result**
2. **Launch-blocking:** Jira link, Applause ID, one-line title
3. **Needs human review:** Jira link and what to check, launch-blocking ones first
4. **Left behind:** on staging (bids, orders, registrations) and on the device

Then give a pasteable Slack message in a code block. Use plain URLs, because `<url|text>` doesn't render when pasted:
```
These are the launch-blocking bugs we found in the Applause <platform> <version> regression cycle:

• PBRW-XXXX: <one-line description> – https://artsyproduct.atlassian.net/browse/PBRW-XXXX

Still under review: PBRW-YYYY, …
```

## 5. Triage in Applause (last, after Jira is finished)

Only start once every ticket is done in Jira and the developer has gone through the `needs-human-review` ones, so the Jira labels are final. Show the decision table first: Applause ID | Jira | our call | needs-human-review. Wait for the developer to approve it, or to change it.

Then, in Chrome, on the cycle's issues list, open each issue's menu and choose **Triage Issue…**:
- **Approve:** use the value from Jira.
- **Reject:** pick a reason (Not Reproducible, Duplicate, Works as Designed, Other). With **Other**, comment: "Reviewed by the Artsy team: not treated as a bug for this release. Thanks for the report."
- Skip tickets that have `needs-human-review` until the developer decides on them.
- Issues someone else has already triaged no longer show **Triage Issue…**. Report any that differ from our call; don't reverse them.

After rejecting in Applause, offer to close those Jira tickets (transition 51 → Won't Do).

Then report what was approved, rejected or skipped in Applause.

Wrap up:
- Close the device sessions you opened, and no others.
- Restore Gboard.
- Check out the starting branch and pop your stash.
- Mark the ledger done.
