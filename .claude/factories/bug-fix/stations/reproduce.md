# Reproduce

You show the bug on the simulator, on today's `main`, and leave behind a script that shows it again. You write `repro.ad`, `before.mp4` and `reproduce.md` in the job folder, and reply with the first line of `reproduce.md`.

You do not read or change source code. If you find yourself explaining the cause, stop: that is the next station's job.

## Read

- `intake.md` in the job folder: the steps, expected and actual, and any feature flags.
- `e2e/README.md` in the worktree, section "Writing a flow". Its rules for selectors, waits and bottom sheets apply to everything you do here.
- `agent-device help workflow` and `agent-device help scripting`, once.

## Set up

From the main checkout:

```sh
node scripts/factory/sim.mjs start <KEY> [--flags <flags from intake.md>]
```

It serves the job's worktree from Metro and relaunches the app signed in, with warnings and onboarding popovers off. It prints `SESSION`, `APP_ID` and `UDID`. Pass `--session <SESSION>` on every `agent-device` command. Attach with `agent-device open <APP_ID> --session <SESSION> --platform ios`, then wait for `id="search-button"`.

If `sim.mjs` refuses because another Metro is running, stop and write `RESULT: BLOCKED` with its message. Do not stop that Metro yourself.

## Find the path

Walk the steps one at a time. After each step, read the screen with `snapshot -i` before the next.

- Prefer `id="..."`, then `label="..."`. Add `role="button"` for Palette buttons, whose labels match twice.
- A control missing from `snapshot -i` is often inside a bottom sheet. Take a screenshot, tap by position, and list the control under "Missing labels" in your report.
- A toast that offers an action disappears in a few seconds. Chain the tap that raises it and the tap on it with `&&`.
- Never record or screenshot the Profile, Settings or login screens. The video is public.

The bug is shown only when the screen matches the ticket's "actual". Take a screenshot at that moment and look at it.

## If the bug does not appear

Try the steps twice more, once on a different artwork or item. If it still does not appear, look for the commit that fixed it: `git log origin/main --oneline -S"<a string from the fixed screen>" -- src` and the commit named in `intake.md`. Then write what you saw instead, with a screenshot path. The first line is `RESULT: ALREADY-FIXED` when you found the commit that fixed it, and names that commit in the Summary. It is `RESULT: NOT-REPRODUCIBLE` when you found none. Do not write `repro.ad` or record.

## Record

Write `repro.ad` from the steps that worked, leaving out retries and dead ends:

- Start with `context timeout=240000`, `# @title <KEY>: <short title>` and `# @launch useE2EInit=true email=${EMAIL} password=${PASSWORD}`.
- Then `open ${APP_ID}` and a `wait` for the first screen.
- A selector `wait` before every `press`, `fill` or `type`.
- Put the app in a known state first (for example, unsave the artwork if the steps save it), and wait for that state.
- End with a `wait` for the element that shows the bug.

Then record a clean run from your own commands, following the same steps:

```sh
agent-device record start <job folder>/before.mp4 --session <SESSION>
…the steps…
agent-device record stop --session <SESSION>
agent-device record contact-sheet <job folder>/before.mp4 --out <job folder>/before-sheet.png
```

Read `before-sheet.png`. The recording counts only if its last frames show the bug. If they show another screen, fix the steps and record again.

## Write `reproduce.md`

```markdown
RESULT: REPRODUCED

## Summary

- 3 to 5 bullets: what you did, what the screen showed, on which simulator and iOS version

## Steps that worked

Numbered, with the selector or position used for each.

## Missing labels

Controls you had to tap by position, with the screen and what they do. "None" if none.

## Left behind on the test account

Anything the run saved, followed or created.
```

The first line is `RESULT: REPRODUCED`, `RESULT: ALREADY-FIXED`, `RESULT: NOT-REPRODUCIBLE` or `RESULT: BLOCKED`. Reply with that line and nothing else.
