# Releases: `wicked-release-check` and the release-it config

A project releases by running `pnpm release` on `main`. release-it, with the conventional changelog plugin, picks the next version from the commits since the last tag (`feat` → minor, `fix` and `perf` → patch, a breaking change → major), writes CHANGELOG.md, then commits, tags and pushes. No CI service is involved, nothing is published to npm, and no GitHub release is made.

`config/release-it.json` holds those steps. Before anything else it runs `pnpm preflight` and `pnpm release:check`. Once the version is chosen, its `after:bump` hook runs [`wicked-version`](version.md), which writes it into package.json and the project's other version files. release-it's own npm step is off, because it calls `npm`.

`wicked-release-check` is `release:check`. It:

1. lints every commit since the last release with commitlint, which catches commits made with `--no-verify`;
2. stops the release when none of them is user-visible (`feat`, `fix`, `perf`, `revert` or a breaking change): such a release would have an empty changelog entry, and when the preset picks no version release-it asks for one, or cuts a patch with `--ci`.

The changelog lists `feat` under Added, `fix` under Fixed, `perf` under Changed and `revert` under Reverted. `refactor`, `build`, `ci`, `docs`, `test`, `style` and `chore` are left out, and don't bump the version on their own. The config marks them `"effect": "hidden"`, which the conventionalcommits preset has read since v10, the version `@release-it/conventional-changelog` 12 uses. The older `"hidden": true` is ignored by it, and would list those commits without a heading. `src/release-config.test.ts` runs the config through the real preset to catch a change like that.

## Integrate

```bash
pnpm add -D release-it @release-it/conventional-changelog
```

Commits must already be checked by [commitlint](commitlint.md), and the project needs a `preflight` script.

package.json:

```json
{
  "scripts": {
    "release": "release-it",
    "release:check": "wicked-release-check"
  }
}
```

`.release-it.json`:

```json
{
  "extends": "./node_modules/wicked-devtools/config/release-it.json"
}
```

Add only what differs from the shared config. The project's file is merged over it: plain values replace the shared ones, and lists are joined.

| Project need                              | Add                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| The default branch is not `main`          | `"git": { "requireBranch": "trunk" }`                                                                      |
| Tags don't look like `v1.2.3`             | `"git": { "tagName": "app-v${version}", "tagMatch": "app-v*" }`, and `--match 'app-v*'` on `release:check` |
| The version is kept in more than one file | Nothing here: list the files in package.json for [`wicked-version`](version.md)                            |
| Another step after the version is bumped  | `"hooks": { "after:bump": ["pnpm build:artefact"] }`: a list                                               |

Hooks are lists, and the project's list is joined in front of the shared one. Two things follow:

- Write a project hook as a list, `["…"]`. A plain string replaces the shared list instead of joining it: `"after:bump": "…"` would silently drop `wicked-version`, and the release would leave package.json at the old version.
- Never repeat `hooks.before:init` or `wicked-version`: they would run twice.

If there is no CHANGELOG.md, create one holding only `# Changelog`; if there is one, its first line must be exactly that.

### `wicked-release-check` options

| Option           | Default | Use                                                                                                                                                                                     |
| ---------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--match <glob>` | `v*`    | Which tags mark a release.                                                                                                                                                              |
| `--since <sha>`  | none    | The last commit before Conventional Commits were adopted. Needed until the first release tag exists (it fails without a tag or this). Once a tag newer than it exists, the tag is used. |

## Check the wiring

```bash
pnpm release:check
```

It must not crash. Before any user-visible commit, "No user-visible commits … Nothing to release." is the right answer.

Then a dry run, which changes nothing. It shows the next version and changelog, and lists every command it would run, marked `!`, without running them:

```bash
pnpm exec release-it --dry-run --ci --no-git.requireBranch --no-git.requireCleanWorkingDir --no-git.requireUpstream
```

The `!` lines must be `pnpm preflight`, `pnpm release:check`, `git fetch`, then `pnpm exec wicked-version <next>` once, then the git commit, tag and push. There must be no `npm version` line: if there is, the project's file sets `npm`, and it should not.
