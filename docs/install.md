# Installing and updating

## Install

```bash
pnpm add -D github:William-Owen/wicked-devtools#v1.0.0
```

Use the latest tag (`git ls-remote --tags https://github.com/William-Owen/wicked-devtools`). Then wire in the elements the project wants, each from its own page (see the [README](../README.md)). Nothing is active until it is wired in.

The package is installed from git with its built commands in `dist/`, so it needs no build step in the project. It needs Node 22.18 or later.

Always install it with the `github:` specifier, as above. It isn't published to npm, so a plain `"wicked-devtools": "^1.0.0"` would make pnpm look for it on npm and install whatever package someone else has published under that name.

## What the project installs alongside

The package brings `@clack/prompts` and `@commitlint/config-conventional` itself. The tools it runs or configures are peer dependencies: the project installs the ones it uses, so their own commands are on its path and their versions are the project's choice. All are optional except commitlint and lefthook.

| Element                                                             | The project also installs                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [hooks](hooks.md), [commitlint](commitlint.md), [commit](commit.md) | `lefthook @commitlint/cli @commitlint/types`, plus `oxfmt oxlint` for the pre-commit hook        |
| [release](release.md), [version](version.md)                        | `release-it @release-it/conventional-changelog`                                                  |
| [changelog](changelog.md)                                           | nothing, but the app that imports it lists `wicked-devtools` as its own dependency               |
| [gate](gate.md)                                                     | nothing                                                                                          |
| [inspect](inspect.md)                                               | `@playwright/test @axe-core/playwright` and a Chromium (`pnpm exec playwright install chromium`) |
| [oxlint](oxlint.md)                                                 | `oxlint`, plus `oxlint-tsgolint` for the floating-promises check                                 |
| [oxfmt](oxfmt.md)                                                   | `oxfmt`                                                                                          |
| [typescript](typescript.md)                                         | `typescript`                                                                                     |

## Where configs are referenced from

Each tool finds the shared file in its own way, so the pages give the exact line to use. In short:

- **By path from the project root:** lefthook (`node_modules/wicked-devtools/config/lefthook.yml`), commitlint, release-it and oxlint (`./node_modules/wicked-devtools/config/…`).
- **By package name:** TypeScript (`"extends": "wicked-devtools/config/tsconfig.base.json"`) and oxfmt (`import shared from "wicked-devtools/config/oxfmt.json"`).

By package name, only what package.json's `exports` lists can be reached: `wicked-devtools/changelog`, anything under `wicked-devtools/config/` and `wicked-devtools/package.json`. Paths through `node_modules/` are plain files and aren't limited.

## Building elsewhere

Every `pnpm install` that includes devDependencies fetches this package from GitHub, and an app that imports [`wicked-devtools/changelog`](changelog.md) needs it to build. So wherever a project is installed or built outside your machine, such as a Docker image, must be able to reach github.com:

- The repository is public, so no GitHub token is needed. If a build still sets one up for this package (a git `insteadOf` rule with an access token), that can be removed.
- A `file:` dependency (below) can't be fetched there at all: the build context doesn't contain the folder next to the project.

## Update

When a new version is released (see [development](development.md#release)), update each project in its own time:

```bash
pnpm add -D github:William-Owen/wicked-devtools#v1.1.0
pnpm preflight
```

Read the package's CHANGELOG.md first. A major version means something a project relies on changed: a config, a command's options or the piped-answers order of `wicked-commit`.

## Trying a change before it is released

From a project next to a local clone of this repo:

```bash
pnpm add -D wicked-devtools@file:../wicked-devtools
```

`file:` copies the package as it would be installed, so run `pnpm build` in wicked-devtools first and refresh the copy after each change (`pnpm install --force`). In a workspace, the path in an app's own package.json is relative to that app, such as `file:../../../wicked-devtools`. Put the GitHub tag back everywhere before committing the project.
