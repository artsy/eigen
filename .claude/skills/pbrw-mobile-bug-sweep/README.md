# PBRW Bug Sweep: how to use it

A Claude Code skill that works through eigen bugs on the PBRW Jira board (Applause and internal mobile QA reports). It picks tickets, reproduces them on your simulator and emulator, fixes them, opens draft PRs with before/after videos, and updates Jira. You stay in the loop at a few checkpoints.

This file is for humans. Claude follows `SKILL.md`.

## Prerequisites

### One-time setup

1. **React Native environment for iOS and Android**: Xcode with an iOS simulator, Android Studio with an emulator (AVD), JDK and the Android SDK. Both must be running (booted, app installed) before a sweep: preflight stops if either is missing. Follow the [React Native environment setup](https://reactnative.dev/docs/set-up-your-environment) for both platforms.
2. **Eigen on your machine**: clone it to `~/Artsy/eigen` and follow [eigen’s Getting Started](https://github.com/artsy/eigen/blob/main/docs/getting_started.md) (`yarn setup:artsy`, `yarn install:all`, `yarn relay`).

### Before every run

Run these in your own terminals, from `~/Artsy/eigen`, before starting the skill:

1. `yarn ios`: builds and installs the app on the iOS simulator.
2. `yarn android`: builds and installs the app on the Android emulator (`yarn android:cached` is faster if nothing native changed).
3. `yarn start`: starts Metro. Leave it running for the whole session. The skill never starts Metro for you.
4. **Log into staging** in the app on both devices.

Then run the preflight check (below) to confirm everything is ready.

### Also needed

- **Tools:** `agent-device`, `gh` 2.99+ (logged in; older versions can't attach media, so `brew upgrade gh`), `ffmpeg`, ImageMagick (`magick`), `adb`, Xcode.
- **Connectors:** Atlassian (Jira) and Notion connected in Claude.
- **Evidence folder:** `~/Artsy/pbrw-evidence/` is where the videos and screenshots go. If Claude can't write there, run `/add-dir ~/Artsy/pbrw-evidence` in the session.
- **Check it all at once:** `.claude/skills/pbrw-mobile-bug-sweep/scripts/preflight.sh`, run from inside `~/Artsy/eigen`.

## Running it

Start a **fresh** Claude Code session inside `~/Artsy/eigen`, then use one of:

```
/pbrw-mobile-bug-sweep                       # default: 5 tickets
/pbrw-mobile-bug-sweep 3                     # pick 3 tickets
/pbrw-mobile-bug-sweep PBRW-2301 PBRW-2298   # work on specific tickets
/pbrw-mobile-bug-sweep resume                # carry on an unfinished batch from the ledger
```

Plain language works too: "sweep PBRW, 5 tickets" or "fix PBRW-2301".

Claude keeps the batch's state in `~/Artsy/pbrw-evidence/batch-<date>.md`. Triage and QA-video reading run in a `pbrw-triage` agent, so the main session's context stays small and the sweep never needs a `/clear`. If a session dies in the middle of a batch, run `/pbrw-mobile-bug-sweep resume` to carry on from the ledger.

Use one batch per session. For more tickets, start a new session. Claude keeps notes between batches in its memory, so it won't retry tickets it already handled.

## What happens, and when it needs you

| Step           | What Claude does                                                                                        | What you do                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Preflight   | Checks Metro, devices, stale simulator sessions, machine load                                           | Fix anything it flags (e.g. start Metro, OK closing a stale session)                                                                                                                                                         |
| 2. Triage      | Picks tickets from Jira, drops ones it can't handle (web views, iPad, social logins, feature requests…) | The shortlist and the Jira write plan are shown and applied without asking: the `pbrw-mobile-bug-sweep` / `mobile` / `eigen` / `force` labels and comments it adds, so later sweeps skip what this one decided. The picked tickets get **assigned to you** |
| 3. QA evidence | Downloads the QA videos from the Notion cards and reads them                                            | –                                                                                                                                                                                                                            |
| 4. Reproduce   | One agent per ticket drives the simulator or emulator. iOS and Android can run at the same time         | Hands off the devices while it runs                                                                                                                                                                                          |
| 5. Fix         | One ticket at a time: fix, test, check on device, commit, open a **draft PR** labelled `experimental` and `pbrw-mobile-bug-sweep`| –                                                                                                                                                                                                                            |
| 6. Media       | Uploads the before/after videos into the PR descriptions with `gh --attach`                             | **Confirm no personal data is visible** (eigen is public)                                                                                                                                                                    |
| 7. Jira        | Moves fixed tickets to In Review with a link to the PR                                                  | –                                                                                                                                                                                                                            |
| 8. Wrap-up     | Results table, plus a list of what it couldn't reproduce and why                                        | **Decide** whether to close the not-reproduced tickets                                                                                                                                                                       |

Expect roughly 3–5 minutes per reproduction, and 5–15 minutes per fix, depending on your machine.

## What you get

- Draft PRs on branches named `<your-gh-handle>/PBRW-<N>-<slug>`, each with a description, the root cause, a regression test and before/after videos.
- Jira tickets assigned to you, moved to In Review with a comment linking the PR.
- Evidence files in `~/Artsy/pbrw-evidence/` (`pbrw<N>_<ios|android>_before.<ext>`, `pbrw<N>_<ios|android>_after.<ext>`).
- A summary table at the end, including anything left behind (test data on staging, dev toggles it changed).

## How it keeps costs down

The main session only plans and decides. The heavy work runs in short-lived helper agents, each with a fresh context:

| Agent             | Model                                                            | Job                                                 |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------------------- |
| `pbrw-triage`     | Opus                                                             | Triage and QA-video reading, briefs into the ledger |
| `pbrw-reproducer` | Sonnet                                                           | Reproduce one ticket on a device                    |
| `pbrw-fixer`      | Sonnet for simple fixes, Opus for data, state or navigation bugs | Fix one ticket and open the PR                      |
| `pbrw-jira`       | Haiku                                                            | Jira updates, batched                               |

On a laptop, fixers never run in parallel: two fixers' tsc and Jest runs at once made the machine unusable.

## Tips

- **Tell it about leftovers** from earlier runs: tickets already assigned to you, unpushed fix branches, worktrees. It also reads its memory notes, but saying it is safer.
- **Leave the devices alone** while the reproducers run. A tap from you can land in the middle of their steps.
- **A ticket that needs a gesture Claude can't do**, like the iOS swipe-back, comes back as BLOCKED. Do the gesture yourself and tell Claude what you saw.
- **To stop a run**, press Esc, or tell Claude which agent to stop.
- **Some tickets can't be reproduced on staging** because the data isn't there (e.g. long saved lists, live sales). They're reported, not forced.

## Troubleshooting

| Symptom                                    | Fix                                                                                                                                                        |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "DEVICE_IN_USE" or the simulator is locked | A leftover agent-device session. Preflight shows it; let Claude close it                                                                                   |
| Machine slows to a crawl                   | Look for heavy Jest runs: `ps -Ao pid,etime,command \| grep jest`. Claude shouldn't run `--findRelatedTests`; if it does, tell it to stop                  |
| No keyboard on the Android emulator        | The default keyboard is agent-device's headless one. Claude switches it only for keyboard tickets                                                          |
| Popover never shows                        | Dev menu → Dev tools → turn off "Hide all onboarding popovers"                                                                                             |
| Video upload fails                         | Check that `gh --version` is 2.99+ and that you have write access to artsy/eigen; rerun `fill_pr_media.py`. It only touches the placeholders that are left |

## Files

```
.claude/skills/pbrw-mobile-bug-sweep/
├── README.md            ← this file
├── SKILL.md             ← instructions Claude follows (edit to change the process)
└── scripts/
    ├── preflight.sh     ← environment check, safe to run anytime
    ├── qa_video_sheet.sh← turns a QA video into one contact-sheet image
    ├── worktree_setup.sh← isolated checkout for model comparisons
    ├── pr_body.sh       ← fills the eigen PR template
    └── fill_pr_media.py ← uploads the before/after media into a PR description (gh --attach)
.claude/agents/pbrw-triage.md, pbrw-reproducer.md, pbrw-fixer.md, pbrw-jira.md
```
