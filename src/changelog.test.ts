import { describe, expect, it } from "vitest";
import { parseChangelog } from "./changelog.ts";

const changelog = `# Changelog

## [Unreleased]

### Added

- Something not released yet

## [1.2.0](https://github.com/acme/app/compare/v1.1.1...v1.2.0) (2026-12-11)


### ⚠ BREAKING CHANGES

* drop Node 22 support
  Node 24 or later is now required.

### Added

* **editor:** export a note as PDF ([abc1234](https://github.com/acme/app/commit/abc1234def))
* show the app version, closes [#12](https://github.com/acme/app/issues/12) ([def5678](https://github.com/acme/app/commit/def5678abc))

### [1.1.1](https://github.com/acme/app/compare/v1.1.0...v1.1.1) (2026-11-02)


### Fixed

* crash when the vault path contains spaces ([1234567](https://github.com/acme/app/commit/1234567))

## 1.1.0 (2026-10-01)

### Changed

* faster search

## [1.0.0] - 2026-01-15

- First public release
`;

describe("parseChangelog", () => {
  const releases = parseChangelog(changelog);

  it("reads every released version in file order and skips Unreleased", () => {
    expect(releases.map((release) => release.version)).toEqual([
      "1.2.0",
      "1.1.1",
      "1.1.0",
      "1.0.0",
    ]);
  });

  it("reads dates from conventional and Keep a Changelog headings", () => {
    expect(releases.map((release) => release.date)).toEqual([
      "2026-12-11",
      "2026-11-02",
      "2026-10-01",
      "2026-01-15",
    ]);
  });

  it("marks breaking sections and strips the warning symbol", () => {
    const [breaking, added] = releases[0]?.sections ?? [];
    expect(breaking).toMatchObject({ title: "BREAKING CHANGES", breaking: true });
    expect(added).toMatchObject({ title: "Added", breaking: false });
  });

  it("joins indented continuation lines onto their entry", () => {
    expect(releases[0]?.sections[0]?.entries).toEqual([
      { text: "drop Node 22 support Node 24 or later is now required." },
    ]);
  });

  it("separates scopes and removes commit and issue links", () => {
    expect(releases[0]?.sections[1]?.entries).toEqual([
      { scope: "editor", text: "export a note as PDF" },
      { text: "show the app version, closes #12" },
    ]);
  });

  it("treats a level three version heading as a release", () => {
    expect(releases[1]?.sections).toEqual([
      {
        title: "Fixed",
        breaking: false,
        entries: [{ text: "crash when the vault path contains spaces" }],
      },
    ]);
  });

  it("puts entries without a section heading under Changes", () => {
    expect(releases[3]?.sections).toEqual([
      { title: "Changes", breaking: false, entries: [{ text: "First public release" }] },
    ]);
  });

  it("reads hand-written notes as plain text, under their own section headings", () => {
    const [release] = parseChangelog(
      [
        "# Changelog",
        "",
        "## 1.0.0 (2026-12-20)",
        "",
        "### Added",
        "",
        "* the changelog page",
        "",
        "The first stable release.",
        "",
        "### The Library",
        "",
        "- **Rotate left** turns a photo ([docs](docs/media.md#rotating-a-photo)), at `/library`.",
      ].join("\n"),
    );
    expect(release?.sections).toEqual([
      { title: "Added", breaking: false, entries: [{ text: "the changelog page" }] },
      {
        title: "The Library",
        breaking: false,
        entries: [{ text: "Rotate left turns a photo (docs), at /library." }],
      },
    ]);
  });

  it("lists nothing while notes sit under no version heading", () => {
    expect(parseChangelog("# Changelog\n\nNotes.\n\n### The Library\n\n- Uploads\n")).toEqual([]);
  });

  it("returns no releases for a changelog with only its header", () => {
    expect(parseChangelog("# Changelog\n")).toEqual([]);
  });
});
