# Working on wicked-devtools

## Setup

```bash
pnpm install
pnpm hooks                              # installs the git hooks
pnpm exec playwright install chromium   # for the inspect tests
```

Node's own TypeScript support runs the source directly (`node src/commit.ts`), so a change can be tried before it is built. `pnpm commit` and `pnpm release:check` in this repo use `src/`.

## Layout

| Path                    | What it is                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/commit.ts`         | `wicked-commit`: the form (@clack/prompts) and the piped-answers path.                                |
| `src/message.ts`        | The commit types and message rules, with no terminal or git access. Also used by the release check.   |
| `src/release-check.ts`  | `wicked-release-check`.                                                                               |
| `src/version.ts`        | `wicked-version`.                                                                                     |
| `src/version-files.ts`  | Its settings and matching, with no file access. Also used by the gate for its release files.          |
| `src/changelog.ts`      | The `wicked-devtools/changelog` library export. Must stay free of Node and browser APIs.              |
| `src/gate.ts`           | `wicked-gate`.                                                                                        |
| `src/inspect.ts`        | `wicked-inspect`: drives Playwright.                                                                  |
| `src/inspect-report.ts` | Its settings, page variants and problem list, with no browser.                                        |
| `src/fixtures/`         | A tiny site the inspect test starts as its dev server.                                                |
| `config/`               | The shared configs projects extend.                                                                   |
| `dist/`                 | The built commands and library, with type declarations. Committed, because projects install from git. |
| `docs/`                 | One page per element: what it does and how a project wires it in.                                     |

This repo uses its own configs the way a project does: `.oxlintrc.json`, `oxfmt.config.ts`, `tsconfig.json`, `commitlint.config.ts`, `lefthook.yml` and `.release-it.json` all extend `config/`.

The shared release config runs `pnpm exec wicked-version`, so this repo depends on itself (`"wicked-devtools": "link:."` in devDependencies) to put its own built commands in `node_modules/.bin`. They run from `dist/`, so build before trying them that way.

## dist/ is committed

Node does not strip types from files inside `node_modules`, so projects run the built JavaScript in `dist/`. They install straight from GitHub, with no build step, so `dist/` is committed. The pre-commit hook rebuilds it and stages it whenever a commit changes `src/`, so it always matches the source.

## Adding an element

1. The command in `src/<name>.ts` (with `#!/usr/bin/env node`), its logic that needs no I/O in a separate module, tests beside them. Add it to `bin` in package.json and to `entry` in knip.json.
2. Or the config in `config/`. Use it in this repo's own config, so the checks here exercise it.
3. Or code an app imports, in `src/<name>.ts`: add it to `exports` in package.json (pointing at `dist/<name>.js` and its `.d.ts`) and to `entry` in knip.json. Anything reached by package name must be in `exports`.
4. A peer dependency (optional unless every project needs it) for any tool it runs or configures.
5. A page in `docs/` with the same sections as the others: what it does, Integrate, settings, Check the wiring. Link it from the README and from [install](install.md#what-the-project-installs-alongside).
6. Settings a project might need go under its own key in the project's package.json (`"wicked-devtools": { "<name>": { … } }`), with command-line flags where it is a command.

Before releasing a changed config, try it in a project (see [install](install.md#trying-a-change-before-it-is-released)) and compare the tool's output before and after.

## Checks

```bash
pnpm preflight   # lint (and floating promises), format, types, build, knip, tests
```

The tests cover the message, report, version-matching and changelog rules, and run the real `wicked-commit`, `wicked-gate`, `wicked-version` and `wicked-inspect` against throwaway git repositories, projects and a fixture site. The pre-push hook runs `pnpm preflight`.

## Release

```bash
pnpm release
```

This bumps the version from the commits since the last tag, writes CHANGELOG.md, then commits, tags (`v1.2.3`) and pushes. Projects then update to the new tag (see [install](install.md#update)).

A breaking change is a `feat!:` or carries a `BREAKING CHANGE:` footer, so it gets a major version. Breaking here means a project must change something: a config that reports new problems, a renamed command or option, a new required setting, or a different piped-answers order for `wicked-commit`.
