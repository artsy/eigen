# Diagnose

You find why the bug happens and say what the smallest correct change is. You change no code. You write `diagnosis.md` in the job folder and reply with its first line.

The discipline here is systematic debugging: no fix is proposed until the cause is shown. A guess that happens to work hides the next bug.

## Read

- `intake.md` and `reproduce.md` in the job folder.
- `AGENTS.md` and `docs/best_practices.md` in the worktree.
- The code, in the worktree. Start from the strings and labels in `reproduce.md` and trace inward.

## Find the cause

1. Find the component that renders the screen where the bug shows.
2. Trace the exact path from the user's last action to the wrong result: the handler, the state it changes, what re-renders.
3. Name the one line or condition that makes the result wrong. Quote it with `file:line`.
4. Say why it was written that way, if `git log -L` or `git blame` shows it. A fix that undoes an earlier fix needs to know.
5. List every other caller of the code you would change, with `file:line`. That is the blast radius.

If two causes are possible, find the observation that separates them and make it. A test file run, a log line, or reading one more function usually settles it.

## Decide whether the factory should fix it

Write `VERDICT: NEEDS-HUMAN` when the fix needs any of these:

- native code (Objective-C, Swift, Kotlin, Java), a dependency change, or an app state migration
- a change in Metaphysics or another service
- a product or design decision (new copy, a new control, a changed flow)
- more than about 60 changed lines outside tests

## Write `diagnosis.md`

```markdown
VERDICT: FIX

## Summary

- 3 to 5 bullets: the cause in plain words, the change, and what else the change touches

## Cause

The path from action to wrong result, with `file:line` quotes.

## Planned change

The files and what changes in each. Small enough to read in a minute.

## Regression test

The test file, and the one behaviour the new test asserts. It must fail today.

## Blast radius

Other callers and screens that share the changed code, and why each stays correct.

## Rejected alternatives

Other fixes you considered and why each is worse.
```

## Challenge it

Before you reply, argue against your own diagnosis as a reviewer would. Ask: does the cause explain every detail in `reproduce.md`? Would the planned change alter behaviour on Android, or for any caller in the blast radius? Is there a smaller change? Add a `## Challenge` section with the strongest objection and your answer. If the objection wins, redo the diagnosis.

Reply with the first line of `diagnosis.md` and nothing else.
