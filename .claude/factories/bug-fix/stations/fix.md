# Fix

You make the change in `diagnosis.md`, with a test that proves it. You commit on the job's branch in the worktree, write `fix.md` in the job folder, and reply with its first line.

The discipline here is test-driven development: the failing test comes first. The gate that runs after you removes your fix and checks that your test fails without it.

## Where you work

All code changes happen in the worktree. Start every shell command with `cd <worktree> && `, and give file tools absolute paths under it. The only file you write outside it is `<job folder>/fix.md`. Never touch the main checkout.

## Read

- `diagnosis.md`: the planned change and the regression test. Build that, not something larger.
- `AGENTS.md` and `docs/testing.md` in the worktree.
- On a later round, whichever of these the orchestrator names: `gate.md` and `gate.log`, `verify.md`, or `review.md`. Address every failure or blocking finding in it. If you disagree with a finding, check it against the code first, then say why in `fix.md`.

## Build

1. Confirm `git branch --show-current` prints the job's branch.
2. Write the test first. Run it and watch it fail for the reason in the diagnosis: `yarn jest <test file> -t "<name>"`.
3. Make the smallest change that turns it green. Match the surrounding code: its idioms, naming and imports. No comments unless the code cannot say it.
4. Run the whole test file. Never run the full suite or `--findRelatedTests`.
5. If `reproduce.md` lists missing labels on the path, add a `testID` or `accessibilityLabel` to those controls, or `accessible={false}` on the bottom sheet that hides them.
6. Use typographic quotes in user-facing copy and in tests that match it.

If the fix cannot be tested (pure spacing or colour), add a line `NO-TEST: <reason>` to `fix.md`. Use it rarely.

Write `STATUS: BLOCKED` instead of forcing a fix when the diagnosis turns out wrong or the change grows past what it planned.

## Check

From the worktree, run what the gate will run:

```sh
yarn tsc
yarn eslint --ext .ts,.tsx <changed files>
yarn jest <changed test files>
```

Do not run `yarn lint`: it rewrites files.

## Commit

Stage explicit paths, never `git add -A`. One commit, titled like `git log --oneline` on this repo:

```
fix(<KEY>): <what the user no longer sees>
```

Run the commit with `TERM=xterm`. The pre-commit hook reformats and amends, so read `git log -1` afterwards. Leave the tree clean. Do not push.

## Write `fix.md`

```markdown
STATUS: READY

## Summary

- 3 to 5 bullets: what changed, in which files, and what the new test asserts

## Evidence

The test failing before the change and passing after: the command and the one line of output for each.

## Round <N>

On later rounds, each failure or finding you were given and what you did about it.
```

Reply with the first line of `fix.md` and nothing else.
