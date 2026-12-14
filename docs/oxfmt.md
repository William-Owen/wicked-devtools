# oxfmt config

`config/oxfmt.json` holds the shared formatting settings: 100-character lines (oxfmt's defaults otherwise, so double quotes and semicolons) and the files no project formats: the pnpm lockfile, CHANGELOG.md (release-it writes it), build output, coverage, reports and `scripts/tmp/`.

## Integrate

```bash
pnpm add -D oxfmt
```

oxfmt has no `extends`, so the project's config is a TypeScript file that spreads the shared settings in. Replace `.oxfmtrc.json` with `oxfmt.config.ts`:

```ts
import { defineConfig } from "oxfmt";
import shared from "wicked-devtools/config/oxfmt.json" with { type: "json" };

export default defineConfig({
  ...shared,
  ignorePatterns: [
    ...shared.ignorePatterns,
    // This project's generated files:
    "src/routeTree.gen.ts",
  ],
});
```

Delete `.oxfmtrc.json`: with both files present, oxfmt stops with "Both '.oxfmtrc.json' and 'oxfmt.config.ts' found".

package.json:

```json
{
  "scripts": {
    "fmt": "oxfmt",
    "fmt:check": "oxfmt --check"
  }
}
```

If the project type-checks its config files (`*.config.ts` in a tsconfig), it needs `resolveJsonModule`, which the [shared tsconfig](typescript.md) sets.

## Check the wiring

`pnpm fmt:check` must pass with the same result as before the change. To prove the config is loaded, compare `pnpm exec oxfmt --list-different` with `pnpm exec oxfmt -c <an empty {} file> --list-different`: the second lists files the shared ignores (and the line width) leave alone.
