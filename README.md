# wicked-devtools

Shared tooling for my pnpm projects, kept in one place so it stays the same everywhere. Projects install it from GitHub at a release tag: each one is pinned to a version in its lockfile and moves to a new one when you choose.

Start with [installing and updating](docs/install.md). Each element is optional and documented on its own page: what it does, how to wire it into a project, its settings, and how to check the wiring.

## Commands

| Command                | What it does                                                                                        | Docs                          |
| ---------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------- |
| `wicked-commit`        | A guided form that writes a Conventional Commits message and commits (`pnpm commit`, `commitall`).  | [commit.md](docs/commit.md)   |
| `wicked-release-check` | Before a release: lints the commits since the last one, and stops when none is user-visible.        | [release.md](docs/release.md) |
| `wicked-version`       | During a release: writes the new version into package.json and every other file that keeps it.      | [version.md](docs/version.md) |
| `wicked-gate`          | Remembers which files passed the checks, so a push or second preflight doesn't repeat them.         | [gate.md](docs/gate.md)       |
| `wicked-inspect`       | Opens routes of the running app at four sizes and schemes; reports console, network and axe faults. | [inspect.md](docs/inspect.md) |

## Library

| Import                      | What it does                                                                 | Docs                              |
| --------------------------- | ---------------------------------------------------------------------------- | --------------------------------- |
| `wicked-devtools/changelog` | Parses CHANGELOG.md into releases, sections and entries, for an in-app page. | [changelog.md](docs/changelog.md) |

## How a release fits together

1. `wicked-commit` writes each commit message, and the [commitlint](docs/commitlint.md) hook rejects any that don't follow Conventional Commits.
2. `pnpm release` (release-it with the shared config) runs `pnpm preflight` and `wicked-release-check`, picks the next version from the commits, and writes CHANGELOG.md.
3. Its `after:bump` hook runs `wicked-version`, which writes the version into package.json and the project's other version files.
4. release-it commits, tags and pushes. `wicked-gate` sees that the release commit changes only release files, so the push isn't checked twice.
5. The app reads CHANGELOG.md with `wicked-devtools/changelog` to show what's new.

What stays in each project: its CHANGELOG.md, the list of files that hold its version, and the page that shows the changelog.

## Shared configs

| File in `config/`                                          | For                                                                   | Docs                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------- |
| `oxlint.json`, `oxlint-react.json`, `oxlint-promises.json` | oxlint rules: the base, React and accessibility, floating promises    | [oxlint.md](docs/oxlint.md)         |
| `oxfmt.json`                                               | oxfmt settings                                                        | [oxfmt.md](docs/oxfmt.md)           |
| `tsconfig.base.json`                                       | TypeScript language and strictness settings                           | [typescript.md](docs/typescript.md) |
| `commitlint.js`                                            | Commit message rules                                                  | [commitlint.md](docs/commitlint.md) |
| `lefthook.yml`                                             | Pre-commit format and lint, and the `commit-msg` check                | [hooks.md](docs/hooks.md)           |
| `release-it.json`                                          | The release steps, version writing, tag format and changelog sections | [release.md](docs/release.md)       |

Working on this package: [development.md](docs/development.md).

## License

[MIT](LICENSE).
