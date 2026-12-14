# oxlint configs

Three files a project's oxlint configs extend:

| File                          | What it turns on                                                                                                                                                                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config/oxlint.json`          | The base: the `typescript`, `unicorn`, `import`, `promise` and `vitest` plugins, correctness rules as errors and suspicious ones as warnings, no `any`, type-only imports, no import cycles, `console` only for `warn` and `error`. Test files may define functions inside tests. |
| `config/oxlint-react.json`    | For React projects, on `.tsx` and `.jsx` files: the `react` and `jsx-a11y` plugins (hooks rules, accessibility). `react-in-jsx-scope` is off, for the automatic JSX runtime.                                                                                                      |
| `config/oxlint-promises.json` | Only `no-floating-promises`, which needs type information: run separately with `--type-aware`.                                                                                                                                                                                    |

## Integrate

```bash
pnpm add -D oxlint oxlint-tsgolint
```

(`oxlint-tsgolint` only for the floating-promises check.)

`.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": [
    "./node_modules/wicked-devtools/config/oxlint.json",
    "./node_modules/wicked-devtools/config/oxlint-react.json"
  ],
  "ignorePatterns": ["**/dist/**", "**/coverage/**", "**/.reports/**"]
}
```

Leave out `oxlint-react.json` in a project without React.

`.oxlintrc.promises.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": ["./node_modules/wicked-devtools/config/oxlint-promises.json"],
  "ignorePatterns": ["**/dist/**", "**/coverage/**", "**/.reports/**"]
}
```

package.json:

```json
{
  "scripts": {
    "lint": "oxlint && pnpm lint:promises",
    "lint:promises": "oxlint --type-aware -c .oxlintrc.promises.json"
  }
}
```

## Rules for the project's own file

- **`extends` paths** are relative to the file that contains them, so keep the configs at the project root.
- **`ignorePatterns` are not inherited.** Each project lists its own, in both files: build output, generated code, reports. oxlint also skips what `.gitignore` ignores.
- **Additions go after `extends`.** A project's `rules` and `overrides` are applied over the shared ones, for example a rule that only its generated themes need relaxed.

## Turning on the React config in an existing project

The React and accessibility rules find real problems in code that was never checked by them. Run `pnpm exec oxlint` with the React file added, fix what it reports (or turn single rules off in the project's own file, with a reason), then commit the config change with the fixes.

## Check the wiring

Make a file with a known fault, `export const f = (x: any) => x;`, outside any ignored folder: `pnpm exec oxlint <file>` must report `typescript(no-explicit-any)`. Then delete it.
