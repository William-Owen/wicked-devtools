# `wicked-version`: write the release version everywhere it is kept

`pnpm release` picks the next version, then the shared [release config](release.md) runs `wicked-version <version>` from its `after:bump` hook. It writes that version into package.json and every other file the project lists, so the release commit holds all of them.

release-it's own npm step is off (it calls `npm`, which pnpm projects refuse), so this is also what bumps package.json. A project needs no `after:bump` hook of its own for the version.

```bash
wicked-version 1.2.3
```

It runs from the project root (release-it runs hooks there). It checks every file before writing any, so if one no longer matches, the release stops with nothing changed:

```text
wicked-version: no version to set in src/version.ts: nothing matches export const APP_VERSION = "{version}";
```

## Integrate

Use the shared release config (see [release](release.md)). For a project whose only version is in package.json, that is all.

When the version is also kept elsewhere, such as a constant the app shows, an API description or a manifest, list each place in package.json:

```json
{
  "wicked-devtools": {
    "version": {
      "files": [
        { "file": "src/version.ts", "match": "export const APP_VERSION = \"{version}\";" },
        { "file": "openapi.json", "match": "\"title\": \"Demo API\", \"version\": \"{version}\"" }
      ]
    }
  }
}
```

Then delete any script the project had for this, and remove its `after:bump` hook from `.release-it.json`.

## Settings

| Setting         | What it is                                                                         |
| --------------- | ---------------------------------------------------------------------------------- |
| `files[].file`  | The file, as a path from the project root.                                         |
| `files[].match` | The text around the version, with `{version}` where the version goes. Exactly one. |

How `match` works:

- It is plain text, not a regular expression: `(`, `.` and `$` mean themselves.
- Any whitespace in it matches any whitespace in the file, line breaks included. A match that spans lines in a formatted JSON file can be written on one line, as in the `openapi.json` example.
- `{version}` matches whatever version is there now: digits, letters, `.`, `+` and `-`.
- Only the **first** match in the file is changed. Include enough text around the version to pin the right one: in `openapi.json`, `"version"` alone would also match a schema property, so the example starts at the title.

package.json is always written, using its first `"version": "…"` field, which is the package's own when `name` and `version` come first as usual. To match it differently, list `package.json` yourself: your entry replaces the default.

The files listed here count as release files for [`wicked-gate`](gate.md), so a release commit that changes only them and CHANGELOG.md is not checked twice.

## Check the wiring

Write a test version, look, then write the current one back:

```bash
pnpm exec wicked-version 9.9.9
git diff --stat              # package.json and every listed file, one line each
pnpm exec wicked-version 1.0.0   # the version from package.json before the test
git diff --stat              # nothing left from the test
```

Then a release dry run (see [release](release.md#check-the-wiring)) lists `! pnpm exec wicked-version <next>` once, and no `npm version`.
