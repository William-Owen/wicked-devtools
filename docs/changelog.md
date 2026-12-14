# `wicked-devtools/changelog`: read CHANGELOG.md in the app

A parser for the CHANGELOG.md that [`pnpm release`](release.md) writes, so an app can show its own release notes on a "What's new" or changelog page. It is the one part of this package an app imports rather than runs:

```ts
import { parseChangelog, type ChangelogRelease } from "wicked-devtools/changelog";

const releases: ChangelogRelease[] = parseChangelog(markdown);
```

It has no Node or browser dependencies, so it runs at build time, in the browser or on a server. The page that shows the result stays in each app, written with that app's own components.

## What it returns

Releases, newest first, as they appear in the file:

```ts
type ChangelogRelease = {
  version: string; // "1.2.0"
  date?: string; // "2026-12-11"
  sections: {
    title: string; // "Added", "Fixed", "BREAKING CHANGES"
    breaking: boolean; // true for the breaking-changes section
    entries: { scope?: string; text: string }[];
  }[];
};
```

What it reads:

- release-it's conventional changelog headings, `## [1.2.0](compare-url) (2026-12-11)`, and `###` for patch releases;
- Keep a Changelog headings from before release-it, such as `## [1.0.0] - 2026-01-15`;
- `**scope:**` at the start of an entry, which becomes `scope`;
- indented lines under an entry, which are joined onto it.

What it leaves out:

- the `Unreleased` section;
- commit-hash links (other links are reduced to their text);
- bold and code marks, so every entry is plain text;
- the ⚠ symbol and other leading symbols in section titles.

Entries before any section heading go under `Changes`. Text that isn't under a version heading is ignored.

## Integrate

The app that imports it lists it as its own dependency, next to the project's root devDependency, at the same tag:

```bash
pnpm --filter <app> add github:William-Owen/wicked-devtools#v1.1.0
```

In a Vite app, read the file at build time, so every build describes itself and nothing is fetched. Use the path from the importing file to the project root:

```ts
// src/lib/changelog.ts
import { parseChangelog } from "wicked-devtools/changelog";
import markdown from "../../CHANGELOG.md?raw";

export const releases = parseChangelog(markdown);
```

`?raw` needs Vite's client types (`"types": ["vite/client"]` in the app's tsconfig). Without Vite, read the file on the server with `readFileSync` and pass the text in.

Show the result with the app's own components: version and date as a heading, each section's title, and its entries as a list with the scope in front. Mark the breaking section so it stands out.

The app is now built with this package, so wherever the app is built (a Docker image, say) must be able to install it. See [install](install.md#building-elsewhere).

## Check the wiring

A test that parses the project's real CHANGELOG.md shows that the import resolves and the file is read:

```ts
import { expect, it } from "vitest";
import { releases } from "./changelog.ts";

it("reads the project's changelog", () => {
  expect(Array.isArray(releases)).toBe(true);
});
```

Then open the page in the running app: the newest release is at the top, with its date.
