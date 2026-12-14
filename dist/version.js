#!/usr/bin/env node
/**
 * `wicked-version <version>`: writes a release's version into every file the project keeps it
 * in. release-it runs it with the version it chose, from the shared `after:bump` hook, so the
 * release commit holds them all (docs/version.md).
 *
 *   wicked-version 1.2.3
 *
 * package.json's own version is always written. Other places come from the project's
 * package.json, paths relative to it:
 *
 *   "wicked-devtools": { "version": { "files": [
 *     { "file": "src/version.ts", "match": "export const APP_VERSION = \"{version}\";" }
 *   ] } }
 *
 * Every file is checked before any is written, so a match that no longer finds anything
 * stops the release with nothing changed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isVersion, setVersion, versionTargets } from "./version-files.js";
const fail = (message, code = 1) => {
    process.stderr.write(`wicked-version: ${message}\n`);
    process.exit(code);
};
const version = process.argv[2] ?? "";
if (!isVersion(version))
    fail("usage: wicked-version 1.2.3", 64);
const root = process.cwd();
const manifest = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const updates = versionTargets(manifest).map(({ file, match }) => {
    let source = "";
    try {
        source = readFileSync(resolve(root, file), "utf8");
    }
    catch {
        fail(`can't read ${file}`);
    }
    let updated;
    try {
        updated = setVersion(source, match, version);
    }
    catch (error) {
        fail(`${file}: ${error.message}`);
    }
    if (updated === undefined)
        fail(`no version to set in ${file}: nothing matches ${match}`);
    return { file, updated: updated ?? source };
});
for (const { file, updated } of updates) {
    writeFileSync(resolve(root, file), updated);
    process.stdout.write(`version ${version} → ${file}\n`);
}
