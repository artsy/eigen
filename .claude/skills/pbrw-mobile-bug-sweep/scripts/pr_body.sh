#!/bin/bash
# usage: pr_body.sh <resolves-line> <description-file> <android:x|space> <ios:x|space> <ui:x|space> <tests:x|space> <changelog-line> > out
cat <<EOT
This PR resolves $1

### Description

$(cat "$2")

### PR Checklist

- [x] I have tested my changes on the following platforms:
  - [$3] **Android**.
  - [$4] **iOS**.
- [x] I hid my changes behind a **[feature flag]**, or they don't need one.
- [$5] I have included **screenshots** or **videos** at least on **Android**, or I have not changed the UI.
- [$6] I have added **tests**, or my changes don't require any.
- [x] I added an **[app state migration]**, or my changes do not require one.
- [x] I have documented any **follow-up work** that this PR will require, or it does not require any.
- [x] I have added a **changelog entry** below, or my changes do not require one.

### To the reviewers 👀

- [ ] I would like **at least one** of the reviewers to **run** this PR on the simulator or device.

<!-- pr-preview:start -->

<!-- PR preview section, to be updated when there's a preview bundle for the PR -->

<!-- pr-preview:end -->

<details><summary>Changelog updates</summary>

### Changelog updates

#### Cross-platform user-facing changes

- $7

<!-- end_changelog_updates -->

</details>

Need help with something? Have a look at our [docs], or get in touch with us.

[app state migration]: ../blob/main/docs/adding_state_migrations.md
[feature flag]: ../blob/main/docs/developing_a_feature.md
[docs]: ../blob/main/docs/README.md

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOT
