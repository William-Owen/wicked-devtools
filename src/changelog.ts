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

const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const VERSION = /^\[?v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?/;
const DATE = /\d{4}-\d{2}-\d{2}/;
const UNRELEASED = /^\[?unreleased\]?/i;
const BULLET = /^\s*[*-]\s+(.*)$/;
const CONTINUATION = /^\s{2,}\S/;
const SCOPE = /^\*\*([^*]+?):\*\*\s*/;
const COMMIT_REF = /\s*\(\[[0-9a-f]{7,40}\]\([^)]*\)\)/g;
const LINK = /\[([^\]]+)\]\([^)]*\)/g;
const LEADING_SYMBOLS = /^[^\p{L}\p{N}]+/u;
const FALLBACK_SECTION = "Changes";

// Hand-written notes (such as a first release's) use bold and code spans; entries are plain text.
const EMPHASIS = /\*\*|`/g;

const cleanText = (raw: string): string =>
  raw.replace(COMMIT_REF, "").replace(LINK, "$1").replace(EMPHASIS, "").replace(/\s+/g, " ").trim();

const startRelease = (version: string, heading: string): ChangelogRelease => {
  const date = DATE.exec(heading.replace(LINK, "$1"))?.[0];
  return date ? { version, date, sections: [] } : { version, sections: [] };
};

const startSection = (heading: string): ChangelogSection => {
  const title = heading.replace(LEADING_SYMBOLS, "").trim();
  return { title, breaking: /breaking/i.test(title), entries: [] };
};

const toEntry = (raw: string): ChangelogEntry => {
  const match = SCOPE.exec(raw);
  const scope = match?.[1];
  if (!match || !scope) return { text: cleanText(raw) };
  return { scope, text: cleanText(raw.slice(match[0].length)) };
};

export const parseChangelog = (markdown: string): ChangelogRelease[] => {
  const releases: ChangelogRelease[] = [];
  let release: ChangelogRelease | undefined;
  let section: ChangelogSection | undefined;
  let entry: ChangelogEntry | undefined;

  for (const line of markdown.split(/\r?\n/)) {
    const heading = HEADING.exec(line);

    if (heading) {
      const level = heading[1]?.length ?? 0;
      const text = heading[2] ?? "";
      const version = VERSION.exec(text)?.[1];
      entry = undefined;
      section = undefined;

      if (version) {
        release = startRelease(version, text);
        releases.push(release);
      } else if (level === 1 || UNRELEASED.test(text)) {
        release = undefined;
      } else if (release) {
        section = startSection(text);
        release.sections.push(section);
      }
      continue;
    }

    if (!release) continue;

    const bullet = BULLET.exec(line)?.[1];

    if (bullet !== undefined) {
      if (!section) {
        section = startSection(FALLBACK_SECTION);
        release.sections.push(section);
      }
      entry = toEntry(bullet);
      section.entries.push(entry);
    } else if (entry && CONTINUATION.test(line)) {
      entry.text = cleanText(`${entry.text} ${line}`);
    } else if (line.trim() !== "") {
      entry = undefined;
    }
  }

  return releases;
};
