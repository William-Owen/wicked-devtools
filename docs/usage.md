# Using wicked-devtools in a project

## Install

```bash
pnpm add -D github:William-Owen/wicked-devtools#v1.0.0 \
  @commitlint/cli @commitlint/types lefthook release-it @release-it/conventional-changelog
```

The package brings `@clack/prompts` and `@commitlint/config-conventional` with it. The tools it configures (commitlint, lefthook, release-it and its changelog plugin) are peer dependencies: the project installs them, so their command-line tools are on its path. A project that does not release with release-it can leave out the last two.

The project also needs oxfmt and oxlint for the pre-commit hook, and a `preflight` script for the release.

Projects that block dependency build scripts (pnpm's `allowBuilds`) should set `lefthook: false` and install the hooks from a `prepare` script, as below.

## Wire it up

**package.json**

```json
{
  "scripts": {
    "prepare": "lefthook install",
    "commit": "wicked-commit",
    "commitall": "wicked-commit --all",
    "release": "release-it",
    "release:check": "wicked-release-check"
  }
}
```

Give `release:check` the options the project needs: `--since <sha>` for the last commit before Conventional Commits were adopted (until the first release tag exists), and `--match '<glob>'` when release tags are not `v*`.

**commitlint.config.ts**

```ts
import type { UserConfig } from "@commitlint/types";

const config: UserConfig = {
  extends: ["./node_modules/wicked-devtools/config/commitlint.js"],
};

export default config;
```

commitlint rewrites bare package names in `extends`, so the shared config is referenced by its path.

**lefthook.yml**

```yaml
extends:
  - node_modules/wicked-devtools/config/lefthook.yml

# The project's own hooks, such as a pre-push gate, go here as usual.
```

The shared file defines `pre-commit` (oxfmt then oxlint on the staged files, re-staging what the formatter fixes) and `commit-msg` (commitlint). `pre-commit` jobs in the project's own file are added to the shared ones and run first. Check the merged result with `pnpm exec lefthook dump`.

**.release-it.json**

```json
{
  "extends": "./node_modules/wicked-devtools/config/release-it.json",
  "hooks": {
    "after:bump": "node scripts/version.ts ${version}"
  }
}
```

The shared config releases from `main` with `v1.2.3` tags, never publishes to npm or creates a GitHub release, runs `pnpm preflight` and `pnpm release:check` before anything else, and writes CHANGELOG.md with Keep a Changelog sections (`feat` → Added, `fix` → Fixed, `perf` → Changed, `revert` → Reverted; other types are hidden).

The project's file is merged over it: plain values replace the shared ones, and lists are joined, so do not repeat `before:init` (it would run twice). Add other hooks, such as `after:bump`, freely.

## `wicked-commit`

```
pnpm commit              commit what is staged
pnpm commitall           stage every change, then commit (nothing is staged until you confirm)
pnpm commit --dry-run    ask, then print the message without committing
```

In a terminal it is a guided form: type to filter the kinds of change, Esc or Ctrl+C to cancel. It suggests the area from the most-changed folder under `apps/`, `packages/`, `plugins/`, `themes/`, `libs/`, `services/`, `modules/` or `tools/`, keeps the summary within commitlint's 100-character header, wraps the detail at 100 characters and adds `BREAKING CHANGE:` and `Closes #N` footers.

Answers can also be piped in, one a line, which is how scripts and agents use it:

```
type          a name (fix) or menu number (2)
area          empty for the suggestion, "-" for none
summary
detail        one line, or empty
breaking      y or n (empty is n)
what breaks   only after y
issues        such as "12 14", or empty
confirm       y or n (empty is y); not asked with --dry-run
```

```bash
printf 'fix\n\nhandle empty titles\n\nn\n12\ny\n' | pnpm commit
```

A piped answer that fails a check is reported, and the next line is read in its place.

## Update

Release a new version of this package (see [development](development.md)), then in each project:

```bash
pnpm add -D github:William-Owen/wicked-devtools#v1.1.0
```

Each project stays on the version in its lockfile until it is updated, so a change can be tried in one project before the others.
