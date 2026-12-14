/**
 * Parses CHANGELOG.md into releases, newest first, as they appear in the file.
 *
 * Reads both formats a project is likely to hold:
 * - conventional changelog output from release-it, where a version heading
 *   looks like `## [1.2.0](compare-url) (2026-12-11)` and patch releases use `###`;
 * - Keep a Changelog history from before adoption, such as `## [1.0.0] - 2026-01-15`.
 *
 * The Unreleased section is skipped. Commit hash links are dropped, other
 * markdown links are reduced to their text, and bold and code marks are
 * removed, so entries are plain text.
 *
 * Imported as `wicked-devtools/changelog`, usually at build time (docs/changelog.md). Pure:
 * no Node or browser APIs, so it runs in either.
 */
export type ChangelogEntry = {
    scope?: string;
    text: string;
};
export type ChangelogSection = {
    title: string;
    breaking: boolean;
    entries: ChangelogEntry[];
};
export type ChangelogRelease = {
    version: string;
    date?: string;
    sections: ChangelogSection[];
};
export declare const parseChangelog: (markdown: string) => ChangelogRelease[];
