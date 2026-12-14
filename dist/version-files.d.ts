/**
 * Where a project keeps its version, and how to write a new one there. Used by
 * `wicked-version` to write it and by `wicked-gate` to know which files a release commit
 * touches (docs/version.md).
 *
 * Each place is a file and a `match`: the text around the version, with `{version}` where
 * the version goes. Whitespace in `match` matches any whitespace, line breaks included, so
 * text that spans lines in a formatted JSON file can be written on one line.
 */
export type VersionTarget = {
    file: string;
    match: string;
};
/** A semantic version, with an optional pre-release part: `1.2.3` or `2.0.0-beta.1`. */
export declare const isVersion: (text: string) => boolean;
/** The `match` text as a pattern with three groups: before, the version, after. */
export declare const patternFor: (match: string) => RegExp;
/** The source with the first match's version replaced, or undefined when nothing matches. */
export declare const setVersion: (source: string, match: string, version: string) => string | undefined;
/**
 * package.json's version first, then the project's own places, from its settings. A project
 * that lists package.json itself replaces the default match for it.
 */
export declare const versionTargets: (manifest: unknown) => VersionTarget[];
