/**
 * The parts of `wicked-inspect` that need no browser: its settings, the page variants and how
 * a page's report becomes a list of problems.
 */
export const VARIANTS = [
    { name: "desktop-light", viewport: { width: 1440, height: 900 }, colorScheme: "light" },
    { name: "desktop-dark", viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
    { name: "mobile-light", viewport: { width: 390, height: 844 }, colorScheme: "light" },
    { name: "mobile-dark", viewport: { width: 390, height: 844 }, colorScheme: "dark" },
];
export const INSPECT_DEFAULTS = {
    server: "pnpm exec vite dev --host 127.0.0.1 --port {port} --strictPort",
    signIn: "tests/e2e/sign-in.ts",
    out: ".reports/inspect",
};
/** Defaults, then package.json's `wicked-devtools.inspect`, then the command line. */
export const resolveSettings = (manifest, flags) => {
    const fromManifest = manifest?.["wicked-devtools"]?.inspect ?? {};
    const fromFlags = Object.fromEntries(Object.entries(flags).filter(([, value]) => value !== undefined));
    return { ...INSPECT_DEFAULTS, ...fromManifest, ...fromFlags };
};
export const serverCommand = (template, port) => {
    if (!template.includes("{port}")) {
        throw new Error(`The server command must contain {port}: ${template}`);
    }
    return template.replaceAll("{port}", String(port));
};
/** A route as a folder name: /cart/items → cart-items, / → index. */
export const slugFor = (route) => {
    const slug = route.replaceAll(/[^a-zA-Z0-9]+/g, "-").replaceAll(/^-+|-+$/g, "");
    return slug === "" ? "index" : slug;
};
export const emptyReport = (route, variant, screenshot) => ({
    route,
    variant,
    screenshot,
    finalUrl: "",
    title: "",
    status: null,
    pageErrors: [],
    consoleErrors: [],
    consoleWarnings: [],
    failedRequests: [],
    badResponses: [],
    axeViolations: [],
    inspectError: null,
});
/** Everything wrong with a page, one line each. Console warnings are not problems. */
export const problemsIn = (report) => {
    const problems = [];
    if (report.inspectError !== null)
        problems.push(`could not inspect: ${report.inspectError}`);
    if (report.status !== null && report.status >= 400)
        problems.push(`HTTP ${report.status}`);
    for (const error of report.pageErrors)
        problems.push(`page error: ${error.split("\n")[0] ?? ""}`);
    for (const error of report.consoleErrors)
        problems.push(`console error: ${error}`);
    for (const request of report.failedRequests)
        problems.push(`request failed: ${request}`);
    for (const response of report.badResponses)
        problems.push(`bad response: ${response}`);
    for (const violation of report.axeViolations) {
        problems.push(`axe ${violation.impact}: ${violation.id} - ${violation.help} (${violation.targets.length} element(s))`);
    }
    return problems;
};
