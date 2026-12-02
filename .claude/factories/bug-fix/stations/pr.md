# Pull request

You push the job's branch and open its pull request with the before and after videos. You write `pr.md` in the job folder and reply with its first line.

## Read

- `intake.md`, `diagnosis.md`, `fix.md` and `verify.md` in the job folder.
- `docs/pull_request_template.md` in the worktree. Use its sections, delete its HTML comments, and keep the `pr-preview` markers.

## Write the body

Save it as `<job folder>/pr-body.md`.

- First line: `This PR resolves [<KEY>](https://artsyproduct.atlassian.net/browse/<KEY>)`.
- **Description:** what the user saw, the cause in two sentences, and the change. A small `diff` block when it makes the change clearer. Say which simulator and iOS version the videos come from, and that Android was not run.
- **Videos:** each on its own paragraph, so GitHub renders a player:

  ```markdown
  **Before**

  ![](before.mp4)

  **After**

  ![](after.mp4)
  ```

- **Checklist:** tick only what is true. iOS tested, Android not. Leave the "screenshots or videos at least on Android" box unticked.
- **Changelog:** one line under the right heading, in the user's words.
- End with these two lines:

  ```
  🤖 Generated with [Claude Code](https://claude.com/claude-code)

  Assisted-by: Claude:<model>
  ```

Plain words, active voice, no praise for the change.

## Open it

From the job folder, so the video paths resolve:

```sh
git -C <worktree> push -u origin <branch>
gh pr create --repo artsy/eigen --base main --head <branch> \
  --title "<the fix commit's title>" \
  --body-file <absolute path to pr-body.md> \
  --attach before.mp4 --attach after.mp4 \
  --label ai-review-merge-risk
```

Leave `--label` out when `gh label list --repo artsy/eigen --search ai-review-merge-risk` prints nothing: `gh` refuses a label the repo does not have. Never create a label.

Write the body file path literally in the command, with no shell variable: the PR conventions hook reads it from the command text. Open the PR ready, not as a draft, or the AI review skips it. Run `gh` with `GITHUB_TOKEN` unset.

Then confirm both videos uploaded: `gh pr view <number> --json body` must contain two `user-attachments` links.

Never merge, and never comment on the pull request.

## Write `pr.md`

```markdown
PR: <url>

## Summary

- the title, the branch, and that both videos uploaded
```

Reply with the first line of `pr.md` and nothing else.
