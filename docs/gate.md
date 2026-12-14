# `wicked-gate`: don't repeat checks that already passed

Remembers which files have passed the checks. Run `pnpm preflight`, commit, push: the push's checks are skipped, because those exact files already passed. Pushing again after rewording a commit, or after a push that failed on the network, also skips them.

## How it decides

- Files are identified by their Git tree hash, not by commit. A reworded, amended or rebased commit with the same contents counts as passed; any change to a tracked file means the checks run.
- What is remembered is the files on disk when the checks ran: staged, unstaged and untracked (not ignored). A pass with uncommitted changes counts only once all of them are committed.
- A file that changes while the checks run means the pass isn't remembered.
- There are two kinds of pass. `full` is from `pnpm preflight` (everything ran) and holds anywhere. `changed` is from a pre-push hook that ran only the tests touched since the base ref, so it holds only while the base ref hasn't moved.
- A pass counts only under the same Node version and platform.
- A release commit is let through when the files before it had a `full` pass and it changes only the release files (the changelog and the version files that `pnpm release` writes).
- Anything unexpected (no record, an unreadable one, a Git error) means the checks run. `GATE_FORCE=1` always runs them: use it for what a tree hash can't see, such as `.env`, an out-of-date `node_modules` or a database's state.

Passes are kept in Git's own directory (`.git/gate-passed`; per worktree), never committed. The last 20 are remembered.

## Commands

| Command                      | Exit code                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `wicked-gate begin`          | 0. Notes the files the checks are about to run on.                                    |
| `wicked-gate record full`    | 0. The checks passed: remember the files from `begin`, if they haven't changed since. |
| `wicked-gate record changed` | 0. The same, for a pre-push run of only the changed tests.                            |
| `wicked-gate hit`            | 0 when the files in `HEAD` already passed, else 1. For a pre-push hook's `skip`.      |
| `wicked-gate passed`         | 0 when the files on disk already passed `full`, else 1. For the start of `preflight`. |

`begin` and `record` never fail: if they can't work, the pass just isn't remembered.

## Integrate

package.json: wrap the existing checks. `preflight` skips itself when the files already passed, and the checks record a `full` pass at the end:

```json
{
  "scripts": {
    "preflight": "wicked-gate passed || pnpm preflight:checks",
    "preflight:checks": "wicked-gate begin && pnpm lint && pnpm fmt:check && pnpm typecheck && pnpm test && wicked-gate record full"
  }
}
```

`lefthook.yml`: skip the whole pre-push hook on a hit, and record a `changed` pass when it succeeds. `piped: true` stops at the first failure, so a pass is recorded only when every check passed:

```yaml
pre-push:
  skip:
    - run: pnpm exec wicked-gate hit
  piped: true
  jobs:
    - name: gate begin
      run: pnpm exec wicked-gate begin
    - name: checks
      group:
        parallel: true
        jobs:
          - name: typecheck
            run: pnpm typecheck
          - name: test
            run: pnpm vitest run --changed origin/main
    - name: gate record
      run: pnpm exec wicked-gate record changed
```

In lefthook, write `pnpm exec wicked-gate`: hooks run without `node_modules/.bin` on the path. If the pre-push hook runs every test, record `full` instead of `changed`.

## Settings

Optional, in the project's package.json:

```json
{
  "wicked-devtools": {
    "gate": {
      "base": "origin/main",
      "releaseFiles": ["CHANGELOG.md", "package.json", "public/sbom.json"]
    }
  }
}
```

| Setting        | Default                            | What it is                                                                                                               |
| -------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `base`         | `origin/main`                      | The ref the pre-push hook's changed tests compare against. Match the hook's `--changed` ref.                             |
| `releaseFiles` | `["CHANGELOG.md", "package.json"]` | Every file a release commit changes, as paths from the repository root. Add any file a project `after:bump` hook writes. |

The files [`wicked-version`](version.md) writes (its `wicked-devtools.version.files`) are added to `releaseFiles` on their own, so they don't need listing twice.

## Check the wiring

```bash
pnpm preflight                 # runs the checks, then records a pass
pnpm preflight                 # "already passed preflight, so it is skipped"
GATE_FORCE=1 pnpm preflight    # runs them again
```
