# Commit hooks (lefthook)

`config/lefthook.yml` defines two git hooks:

- **pre-commit**: formats the staged files with oxfmt and stages what it fixed, then lints them with oxlint. One after the other, so the linter reads the formatted files. A commit of only files the formatter ignores passes.
- **commit-msg**: checks the message with commitlint ([commitlint](commitlint.md)).

The pre-push hook is left to each project, because what it should check differs. The [gate](gate.md) makes a heavy one cheap to repeat.

## Integrate

```bash
pnpm add -D lefthook @commitlint/cli oxfmt oxlint
```

package.json, so every clone gets the hooks:

```json
{
  "scripts": {
    "prepare": "lefthook install"
  }
}
```

If the project blocks dependency build scripts (pnpm's `allowBuilds` in pnpm-workspace.yaml), set `lefthook: false` there: the `prepare` script installs the hooks instead.

`lefthook.yml`:

```yaml
extends:
  - node_modules/wicked-devtools/config/lefthook.yml

# The project's own hooks, such as pre-push, as usual:
pre-push:
  jobs:
    - name: preflight
      run: pnpm preflight
```

Remove the project's own `commit-msg` commitlint command and any `pre-commit` job that formats or lints staged files with oxfmt and oxlint: the shared file has both, and two would run.

## How it merges

- `pre-commit` jobs in the project's own file are added to the shared ones, and run first.
- Hooks the shared file doesn't define (`pre-push`, say) are the project's alone.
- Commands in hooks run in a plain shell, without `node_modules/.bin` on the path: write `pnpm exec <tool>`, as the shared file does.

## Check the wiring

```bash
pnpm exec lefthook dump
```

The merged config must show the shared `format` and `lint` pre-commit jobs and the `commitlint` command once each, next to the project's own hooks. Then `pnpm exec lefthook install`, and make a commit with a bad message (`git commit --allow-empty -m "stuff"`): it must be refused.
