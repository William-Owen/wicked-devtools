/**
 * The parts of `wicked-inspect` that need no browser: its settings, the page variants and how
 * a page's report becomes a list of problems.
 */
export type Variant = {
    name: string;
    viewport: {
        width: number;
        height: number;
    };
    colorScheme: "light" | "dark";
};
export declare const VARIANTS: Variant[];
export type InspectSettings = {
    /** Starts the dev server; `{port}` is replaced with a free port. */
    server: string;
    /** A module exporting `signIn(page)`, loaded only with `--auth`. */
    signIn: string;
    /** Where screenshots and the report go. Emptied at the start of each run. */
    out: string;
};
export declare const INSPECT_DEFAULTS: InspectSettings;
/** Defaults, then package.json's `wicked-devtools.inspect`, then the command line. */
export declare const resolveSettings: (manifest: unknown, flags: Partial<Record<keyof InspectSettings, string | undefined>>) => InspectSettings;
export declare const serverCommand: (template: string, port: number) => string;
/** A route as a folder name: /cart/items → cart-items, / → index. */
export declare const slugFor: (route: string) => string;
export type PageReport = {
    route: string;
    variant: string;
    screenshot: string;
    finalUrl: string;
    title: string;
    status: number | null;
    pageErrors: string[];
    consoleErrors: string[];
    consoleWarnings: string[];
    failedRequests: string[];
    badResponses: string[];
    axeViolations: {
        id: string;
        impact: string;
        help: string;
        targets: string[];
    }[];
    inspectError: string | null;
};
export declare const emptyReport: (route: string, variant: string, screenshot: string) => PageReport;
/** Everything wrong with a page, one line each. Console warnings are not problems. */
export declare const problemsIn: (report: PageReport) => string[];
