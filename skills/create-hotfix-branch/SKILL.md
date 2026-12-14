---
name: create-hotfix-branch
description: Create a hotfix branch from a project's latest stable GitHub version tag, incrementing the patch number for the staging-vX.Y.Z branch name.
---

Create the branch when the user requests a hotfix branch. Use the named repository or the current repository. If the workspace contains several repositories and the target is unclear, ask which one.

1. Identify the project's GitHub remote. Read its published tag refs with `git ls-remote --tags --refs <remote>`. Select the highest stable tag matching `vMAJOR.MINOR.PATCH` using numeric comparison of all three components. Ignore prerelease suffixes and local-only tags. If the lookup fails or no stable tag exists, report that and stop.
2. Add one to the patch component and build the branch name. For example, `v1.8.0` gives `staging-v1.8.1`, and `v1.8.9` gives `staging-v1.8.10`. The increment applies only to the branch name.
3. Check whether that exact branch already exists locally or on the selected remote. If it exists, report where and stop. Also stop on a lookup error.
4. Fetch the exact tag with `git fetch --no-tags <remote> refs/tags/<tag>`. After a successful fetch, resolve the commit with `git rev-parse --verify 'FETCH_HEAD^{commit}'` so annotated and lightweight tags both work. Create the local branch with `git branch --no-track <branch> <commit>`.
5. Verify `refs/heads/<branch>` points to the resolved commit and report the repository, source tag and branch name. Switch to the branch or push it only when the user requests that action.
