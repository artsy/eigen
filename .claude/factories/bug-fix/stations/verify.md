# Verify

You show, on the simulator, that the bug is gone. You replay the same steps that showed it, record them, and compare. You write `after.mp4` and `verify.md` in the job folder and reply with the first line of `verify.md`.

You change no code. Evidence before claims: you report only what the recording shows.

## Read

- `reproduce.md` and `repro.ad` in the job folder: the steps and selectors that showed the bug.
- `intake.md`: the expected result.
- `fix.md`: whether the fix added labels that change a selector.

## Set up

From the main checkout:

```sh
node scripts/factory/sim.mjs start <KEY> [--flags <flags from intake.md>]
```

Metro now serves the fixed code from the worktree. Pass `--session <SESSION>` on every `agent-device` command, and attach with `agent-device open <APP_ID> --session <SESSION> --platform ios`.

## Record

Follow the steps in `reproduce.md` exactly, with the same starting state, while recording:

```sh
agent-device record start <job folder>/after.mp4 --session <SESSION>
…the same steps…
agent-device record stop --session <SESSION>
agent-device record contact-sheet <job folder>/after.mp4 --out <job folder>/after-sheet.png
```

Where the fix added a `testID` or label, use it in place of a position tap and update `repro.ad` to match.

Never record or screenshot the Profile, Settings or login screens.

## Judge

Read `after-sheet.png` beside `before-sheet.png`.

- The last frames of `after` must show the ticket's expected result, at the same point where `before` showed the bug.
- Check one neighbouring behaviour the diagnosis listed under blast radius, by hand, and say what you saw.
- If the screen still shows the bug, or shows something else wrong, that is `RESULT: STILL-BROKEN`. Say exactly what the screen showed.

## Write `verify.md`

```markdown
RESULT: FIXED

## Summary

- 3 to 5 bullets: what the after recording shows, and the neighbouring behaviour you checked

## Before and after

One line each: what the last frames show.

## Left behind on the test account

Anything the run saved, followed or created.
```

The first line is `RESULT: FIXED`, `RESULT: STILL-BROKEN` or `RESULT: BLOCKED`. Reply with that line and nothing else.
