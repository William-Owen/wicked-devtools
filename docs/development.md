# Working on wicked-devtools

## Setup

```bash
pnpm install
pnpm hooks      # installs the git hooks
```

Node's own TypeScript support runs the source directly: `pnpm commit` and `pnpm release:check` here use `src/`, so a change can be tried before it is built.

## Layout

| Path                   | What it is                                                              |
| ---------------------- | ----------------------------------------------------------------------- |
| `src/message.ts`       | The commit types and the message rules, with no terminal or git access. |
| `src/commit.ts`        | `wicked-commit`: the form (@clack/prompts) and the piped-answers path.  |
| `src/release-check.ts` | `wicked-release-check`.                                                 |
| `config/`              | The shared commitlint, lefthook and release-it configs projects extend. |
| `dist/`                | The built commands. Committed, because projects install from git.       |

## dist/ is committed

Node does not strip types from files inside `node_modules`, so projects run the built JavaScript in `dist/`. Projects install straight from GitHub, with no build step, so `dist/` is committed. The pre-commit hook rebuilds it and stages it whenever a commit changes `src/`, so it always matches the source.

## Checks

```bash
pnpm preflight   # lint, format, types, build, knip, tests
```

The tests cover the message rules (`src/message.test.ts`) and run the real `wicked-commit` with piped answers against a throwaway git repository (`src/commit.test.ts`). The pre-push hook runs `pnpm preflight`.

This repository uses its own tooling: `pnpm commit`, the shared hooks and the shared release config.

## Release

```bash
pnpm release
```

This bumps the version from the commits since the last tag, writes CHANGELOG.md, then commits, tags (`v1.2.3`) and pushes. Projects then update to the new tag (see [usage](usage.md#update)).

A breaking change to a config or to the piped-answers order is a `feat!:` or carries a `BREAKING CHANGE:` footer, so it gets a major version.
