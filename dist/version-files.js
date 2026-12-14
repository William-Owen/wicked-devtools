/**
 * Where a project keeps its version, and how to write a new one there. Used by
 * `wicked-version` to write it and by `wicked-gate` to know which files a release commit
 * touches (docs/version.md).
 *
 * Each place is a file and a `match`: the text around the version, with `{version}` where
 * the version goes. Whitespace in `match` matches any whitespace, line breaks included, so
 * text that spans lines in a formatted JSON file can be written on one line.
 */
/** package.json's own version, which every project has: its first `"version"` field. */
const PACKAGE_JSON = { file: "package.json", match: '"version": "{version}"' };
const PLACEHOLDER = "{version}";
/** A semantic version, with an optional pre-release part: `1.2.3` or `2.0.0-beta.1`. */
export const isVersion = (text) => /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(text);
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const literal = (text) => text.split(/\s+/).map(escape).join("\\s*");
/** The `match` text as a pattern with three groups: before, the version, after. */
export const patternFor = (match) => {
    const parts = match.split(PLACEHOLDER);
    if (parts.length !== 2) {
        throw new Error(`"${match}" must contain ${PLACEHOLDER} exactly once`);
    }
    const [before = "", after = ""] = parts;
    return new RegExp(`(${literal(before)})([0-9A-Za-z.+-]+)(${literal(after)})`);
};
/** The source with the first match's version replaced, or undefined when nothing matches. */
export const setVersion = (source, match, version) => {
    const pattern = patternFor(match);
    if (!pattern.test(source))
        return undefined;
    return source.replace(pattern, (_whole, before, _old, after) => `${before}${version}${after}`);
};
/**
 * package.json's version first, then the project's own places, from its settings. A project
 * that lists package.json itself replaces the default match for it.
 */
export const versionTargets = (manifest) => {
    const settings = manifest?.["wicked-devtools"]?.version;
    const files = settings?.files ?? [];
    return files.some((target) => target.file === PACKAGE_JSON.file)
        ? files
        : [PACKAGE_JSON, ...files];
};
