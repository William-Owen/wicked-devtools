# commitlint config

`config/commitlint.js` holds the commit message rules: [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) as `@commitlint/config-conventional` defines them, with a 100-character header and body lines. The [commit form](commit.md) writes messages that pass them; the `commit-msg` hook ([hooks](hooks.md)) and the [release check](release.md) enforce them.

## Integrate

```bash
pnpm add -D @commitlint/cli @commitlint/types
```

Remove `@commitlint/config-conventional` from the project if it is there: the package brings it.

`commitlint.config.ts`:

```ts
import type { UserConfig } from "@commitlint/types";

const config: UserConfig = {
  extends: ["./node_modules/wicked-devtools/config/commitlint.js"],
};

export default config;
```

Keep the path. commitlint rewrites a bare package name in `extends` (`wicked-devtools/…` becomes `conventional-changelog-lint-config-wicked-devtools/…`) and then can't find it.

A project can add or relax rules after `extends`, in `rules`. Don't: the release reads the same format in every project.

## Check the wiring

```bash
printf 'updated stuff' | pnpm exec commitlint                    # must fail
printf 'feat: show the changelog page' | pnpm exec commitlint    # must pass
```
