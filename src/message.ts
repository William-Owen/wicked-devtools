/**
 * The parts of `wicked-commit` that do not touch the terminal or git: the commit types, how a
 * change list is read, and how the answers become a Conventional Commits message.
 */

/** The commit types, in menu order. `effect` is what the release makes of each one. */
export const TYPES = [
  { name: "feat", meaning: "Something new users can see", effect: "Added · minor release" },
  { name: "fix", meaning: "A bug fix users can see", effect: "Fixed · patch release" },
  { name: "perf", meaning: "A speed-up users can notice", effect: "Changed · patch release" },
  { name: "refactor", meaning: "A code change with no behaviour change", effect: "" },
  { name: "test", meaning: "Tests only", effect: "" },
  { name: "docs", meaning: "Documentation only", effect: "" },
  { name: "build", meaning: "The build system or dependencies", effect: "" },
  { name: "ci", meaning: "Hooks, release tooling, automation", effect: "" },
  { name: "style", meaning: "Formatting only", effect: "" },
  { name: "chore", meaning: "Anything else users never see", effect: "" },
] as const;

export type TypeName = (typeof TYPES)[number]["name"];

/** A type by its name or its 1-based number in the menu. */
export const findType = (answer: string): TypeName | undefined => {
  const wanted = answer.trim().toLowerCase();
  return TYPES.find(({ name }, index) => name === wanted || String(index + 1) === wanted)?.name;
};

/** commitlint's limits (config-conventional). */
const HEADER_MAX = 100;
const BODY_LINE_MAX = 100;

export type Change = { status: string; file: string };

/** `git status --porcelain`: "XY path", the index's letter or else the working tree's. */
export const parsePorcelain = (output: string): Change[] =>
  output
    .split("\n")
    .filter(Boolean)
    .map((line) => ({
      status: line.slice(0, 2).trim().charAt(0).replace("?", "A"),
      file: line.slice(3),
    }));

/** `git diff --cached --name-status`: "S\tpath", or "R100\told\tnew" for a rename. */
export const parseNameStatus = (output: string): Change[] =>
  output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status = "", ...paths] = line.split("\t");
      return { status: status.charAt(0), file: paths.at(-1) ?? "" };
    });

/** Folders that hold one package, app or plugin per subfolder in a monorepo. */
const CONTAINERS = /^(?:apps|packages|plugins|themes|libs|services|modules|tools)\/([^/]+)\//;

/** The area most changed files are in: apps/admin/… → admin, packages/lens/… → lens. */
export const suggestScope = (files: string[]): string => {
  const counts = new Map<string, number>();
  for (const file of files) {
    const area = CONTAINERS.exec(file)?.[1];
    if (area) counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  const [first, second] = [...counts].toSorted((a, b) => b[1] - a[1]);
  // Only when one area clearly holds the change.
  return first && (!second || first[1] > second[1]) ? first[0] : "";
};

/** What is wrong with a scope, or nothing. Empty means no scope. */
export const checkScope = (value: string): string | undefined =>
  /^$|^[a-z0-9][a-z0-9/-]*$/.test(value)
    ? undefined
    : "Lower-case letters, numbers and hyphens only.";

/** Fixes the form only: no capital to start (unless an acronym), no full stop to end. */
export const tidySummary = (raw: string): string => {
  const summary = raw.trim().replace(/\.+$/, "");
  return /^[A-Z][a-z]/.test(summary) ? summary.charAt(0).toLowerCase() + summary.slice(1) : summary;
};

const headerPrefix = (type: string, scope: string, breaking: boolean): string =>
  `${type}${scope ? `(${scope})` : ""}${breaking ? "!" : ""}: `;

/** Room left for the summary. One character is kept back for the "!" of a breaking change. */
export const summaryRoom = (type: string, scope: string): number =>
  HEADER_MAX - headerPrefix(type, scope, true).length;

/** What is wrong with a summary, or nothing. */
export const checkSummary = (value: string, room: number): string | undefined => {
  const summary = tidySummary(value);
  if (!summary) return "A summary is needed.";
  return summary.length > room ? `${summary.length - room} characters too long.` : undefined;
};

/** Wraps one line so no line is longer than commitlint allows. */
const wrapLine = (line: string): string => {
  const lines: string[] = [];
  let current = "";
  for (const word of line.split(/\s+/).filter(Boolean)) {
    if (current && current.length + 1 + word.length > BODY_LINE_MAX) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines.join("\n");
};

/** Wraps each line, keeping the line breaks typed (and at most one blank line in a row). */
export const wrap = (text: string): string =>
  text
    .trim()
    .split("\n")
    .map(wrapLine)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

/** "#12, 14" → ["12", "14"]. Anything that is not an issue number is dropped. */
export const parseIssues = (answer: string): string[] =>
  answer
    .split(/[\s,]+/)
    .map((issue) => issue.replace(/^#/, ""))
    .filter((issue) => /^\d+$/.test(issue));

export type Answers = {
  type: string;
  scope: string;
  summary: string;
  detail: string;
  /** What breaks, and what people should do; empty when nothing breaks. */
  breaking: string;
  issues: string[];
};

/** The commit message: header, then the wrapped detail, then the footers. */
export const buildMessage = ({ type, scope, summary, detail, breaking, issues }: Answers) => {
  const header = `${headerPrefix(type, scope, Boolean(breaking))}${tidySummary(summary)}`;
  const footers = [
    ...(breaking ? [wrap(`BREAKING CHANGE: ${breaking}`)] : []),
    ...issues.map((issue) => `Closes #${issue}`),
  ];
  const rest = [wrap(detail), footers.join("\n")].filter(Boolean).join("\n\n");
  return { header, rest, message: rest ? `${header}\n\n${rest}` : header };
};

/** Types that put a commit in the changelog. */
const VISIBLE_TYPE = /^(feat|fix|perf|revert)(\([^)]*\))?!?:/;
const BREAKING_HEADER = /^[a-z]+(\([^)]*\))?!:/;
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE:/m;

/** Whether a commit message would appear in the changelog (and so warrants a release). */
export const isUserVisible = (message: string): boolean => {
  const text = message.trim();
  return VISIBLE_TYPE.test(text) || BREAKING_HEADER.test(text) || BREAKING_FOOTER.test(text);
};
