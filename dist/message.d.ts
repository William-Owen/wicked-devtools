/**
 * The parts of `wicked-commit` that do not touch the terminal or git: the commit types, how a
 * change list is read, and how the answers become a Conventional Commits message.
 */
/** The commit types, in menu order. `effect` is what the release makes of each one. */
export declare const TYPES: readonly [{
    readonly name: "feat";
    readonly meaning: "Something new users can see";
    readonly effect: "Added · minor release";
}, {
    readonly name: "fix";
    readonly meaning: "A bug fix users can see";
    readonly effect: "Fixed · patch release";
}, {
    readonly name: "perf";
    readonly meaning: "A speed-up users can notice";
    readonly effect: "Changed · patch release";
}, {
    readonly name: "refactor";
    readonly meaning: "A code change with no behaviour change";
    readonly effect: "";
}, {
    readonly name: "test";
    readonly meaning: "Tests only";
    readonly effect: "";
}, {
    readonly name: "docs";
    readonly meaning: "Documentation only";
    readonly effect: "";
}, {
    readonly name: "build";
    readonly meaning: "The build system or dependencies";
    readonly effect: "";
}, {
    readonly name: "ci";
    readonly meaning: "Hooks, release tooling, automation";
    readonly effect: "";
}, {
    readonly name: "style";
    readonly meaning: "Formatting only";
    readonly effect: "";
}, {
    readonly name: "chore";
    readonly meaning: "Anything else users never see";
    readonly effect: "";
}];
export type TypeName = (typeof TYPES)[number]["name"];
/** A type by its name or its 1-based number in the menu. */
export declare const findType: (answer: string) => TypeName | undefined;
export type Change = {
    status: string;
    file: string;
};
/** `git status --porcelain`: "XY path", the index's letter or else the working tree's. */
export declare const parsePorcelain: (output: string) => Change[];
/** `git diff --cached --name-status`: "S\tpath", or "R100\told\tnew" for a rename. */
export declare const parseNameStatus: (output: string) => Change[];
/** The area most changed files are in: apps/admin/… → admin, packages/lens/… → lens. */
export declare const suggestScope: (files: string[]) => string;
/** What is wrong with a scope, or nothing. Empty means no scope. */
export declare const checkScope: (value: string) => string | undefined;
/** Fixes the form only: no capital to start (unless an acronym), no full stop to end. */
export declare const tidySummary: (raw: string) => string;
/** Room left for the summary. One character is kept back for the "!" of a breaking change. */
export declare const summaryRoom: (type: string, scope: string) => number;
/** What is wrong with a summary, or nothing. */
export declare const checkSummary: (value: string, room: number) => string | undefined;
/** Wraps each line, keeping the line breaks typed (and at most one blank line in a row). */
export declare const wrap: (text: string) => string;
/** "#12, 14" → ["12", "14"]. Anything that is not an issue number is dropped. */
export declare const parseIssues: (answer: string) => string[];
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
export declare const buildMessage: ({ type, scope, summary, detail, breaking, issues }: Answers) => {
    header: string;
    rest: string;
    message: string;
};
/** Whether a commit message would appear in the changelog (and so warrants a release). */
export declare const isUserVisible: (message: string) => boolean;
