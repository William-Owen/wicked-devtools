#!/usr/bin/env node
var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
/**
 * `wicked-inspect`: looks at one or more routes of the running app and reports what is wrong.
 *
 *   wicked-inspect /                        the home page
 *   wicked-inspect /cart /checkout          several routes
 *   wicked-inspect --auth /account          signed in (see --sign-in)
 *   wicked-inspect --quick /                desktop, light scheme only
 *   wicked-inspect --base-url http://127.0.0.1:4173 /   use a server that is already running
 *
 * Without --base-url (or INSPECT_BASE_URL) it starts its own dev server on a free port, so it
 * works without a proxy and inside a sandbox. It opens each route at mobile and desktop sizes
 * in light and dark schemes, and writes to the output folder:
 *
 *   <route>/<viewport>-<scheme>.png   full-page screenshots
 *   report.json                       HTTP status, console messages, page errors, failed
 *                                     requests and axe violations per page
 *   server.log                        everything the dev server printed
 *
 * It exits with code 1 when any page has a problem, so the summary it prints is enough to tell
 * whether a closer look at the files is needed. Settings: docs/inspect.md.
 */
import { spawn } from "node:child_process";
import { createWriteStream, existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { emptyReport, problemsIn, resolveSettings, serverCommand, slugFor, VARIANTS, } from "./inspect-report.js";
const SERVER_START_TIMEOUT_MS = 60_000;
const SETTLE_TIMEOUT_MS = 5_000;
const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        auth: { type: "boolean", default: false },
        quick: { type: "boolean", default: false },
        "base-url": { type: "string" },
        server: { type: "string" },
        "sign-in": { type: "string" },
        out: { type: "string" },
    },
});
const manifestPath = path.resolve("package.json");
const settings = resolveSettings(existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : undefined, { server: options.server, signIn: options["sign-in"], out: options.out });
const OUTPUT_DIR = path.resolve(settings.out);
const SERVER_LOG = path.join(OUTPUT_DIR, "server.log");
const SIGN_IN_MODULE = path.resolve(settings.signIn);
const routes = positionals.length > 0 ? positionals : ["/"];
const variants = options.quick ? VARIANTS.slice(0, 1) : VARIANTS;
const print = (line) => {
    process.stdout.write(`${line}\n`);
};
const messageOf = (error) => error instanceof Error ? error.message : String(error);
const findFreePort = () => new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        server.close(() => {
            if (address !== null && typeof address === "object")
                resolve(address.port);
            else
                reject(new Error("Could not find a free port"));
        });
    });
});
/**
 * Starts the dev server from the `server` setting rather than the `dev` script, so no proxy
 * (portless, say) is involved and the server is reachable on a plain local port.
 */
const startServer = async () => {
    const port = await findFreePort();
    const baseURL = `http://127.0.0.1:${port}`;
    const child = spawn(serverCommand(settings.server, port), {
        shell: true,
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PORTLESS: "0" },
    });
    const log = createWriteStream(SERVER_LOG);
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    const stop = () => {
        if (child.pid === undefined || child.exitCode !== null)
            return;
        try {
            // Negative pid: the whole process group, so the server goes as well as the shell.
            process.kill(-child.pid, "SIGTERM");
        }
        catch {
            // Already gone.
        }
    };
    const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
    while (Date.now() < deadline) {
        if (child.exitCode !== null) {
            throw new Error(`The dev server exited with code ${child.exitCode}. See ${SERVER_LOG}`);
        }
        try {
            await fetch(baseURL, { signal: AbortSignal.timeout(2_000) });
            return { baseURL, stop };
        }
        catch {
            await delay(250);
        }
    }
    stop();
    throw new Error(`The dev server did not respond within 60 seconds. See ${SERVER_LOG}`);
};
const signInOnce = async (browser, baseURL) => {
    const module = await import(__rewriteRelativeImportExtension(pathToFileURL(SIGN_IN_MODULE).href));
    if (typeof module !== "object" ||
        module === null ||
        !("signIn" in module) ||
        typeof module.signIn !== "function") {
        throw new Error(`${SIGN_IN_MODULE} must export a signIn(page) function`);
    }
    const context = await browser.newContext({ baseURL });
    try {
        const page = await context.newPage();
        await module.signIn(page);
        return await context.storageState();
    }
    finally {
        await context.close();
    }
};
const watch = (page, report, baseURL) => {
    const shorten = (url) => url.startsWith(baseURL) ? url.slice(baseURL.length) : url;
    page.on("pageerror", (error) => report.pageErrors.push(error.stack ?? error.message));
    page.on("console", (message) => {
        const location = message.location();
        const text = `${message.text()} (${shorten(location.url)}:${location.lineNumber})`;
        if (message.type() === "error")
            report.consoleErrors.push(text);
        if (message.type() === "warning")
            report.consoleWarnings.push(text);
    });
    page.on("requestfailed", (request) => {
        const reason = request.failure()?.errorText ?? "failed";
        // Requests cancelled by a navigation are not faults.
        if (reason.includes("ERR_ABORTED"))
            return;
        report.failedRequests.push(`${request.method()} ${shorten(request.url())} ${reason}`);
    });
    page.on("response", (response) => {
        if (response.status() >= 400) {
            report.badResponses.push(`${response.status()} ${response.request().method()} ${shorten(response.url())}`);
        }
    });
};
const inspectPage = async (browser, baseURL, route, variant, storageState) => {
    const screenshot = path.join(OUTPUT_DIR, slugFor(route), `${variant.name}.png`);
    const report = emptyReport(route, variant.name, path.relative(process.cwd(), screenshot));
    const context = await browser.newContext({
        baseURL,
        viewport: variant.viewport,
        colorScheme: variant.colorScheme,
        reducedMotion: "reduce",
        ...(storageState === undefined ? {} : { storageState }),
    });
    try {
        const page = await context.newPage();
        watch(page, report, baseURL);
        const response = await page.goto(route, { waitUntil: "load" });
        report.status = response?.status() ?? null;
        // Give client-side data loading a moment to finish; a page that never goes quiet
        // (polling, streaming) is still inspected as it stands.
        await page.waitForLoadState("networkidle", { timeout: SETTLE_TIMEOUT_MS }).catch(() => { });
        report.finalUrl = page.url().slice(baseURL.length);
        report.title = await page.title();
        await page.screenshot({ path: screenshot, fullPage: true });
        const axe = await new AxeBuilder({ page }).analyze();
        report.axeViolations = axe.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact ?? "unknown",
            help: violation.help,
            targets: violation.nodes.map((node) => node.target.join(" ")),
        }));
    }
    catch (error) {
        report.inspectError = messageOf(error);
    }
    finally {
        await context.close();
    }
    return report;
};
const main = async () => {
    await rm(OUTPUT_DIR, { recursive: true, force: true });
    await mkdir(OUTPUT_DIR, { recursive: true });
    const given = options["base-url"] ?? process.env["INSPECT_BASE_URL"];
    const server = given === undefined
        ? await startServer()
        : { baseURL: given.replace(/\/$/, ""), stop: () => { } };
    const browser = await chromium.launch();
    try {
        const storageState = options.auth ? await signInOnce(browser, server.baseURL) : undefined;
        const reports = [];
        for (const route of routes) {
            const results = await Promise.all(variants.map((variant) => inspectPage(browser, server.baseURL, route, variant, storageState)));
            reports.push(...results);
        }
        await writeFile(path.join(OUTPUT_DIR, "report.json"), `${JSON.stringify(reports, null, 2)}\n`);
        let failed = 0;
        for (const report of reports) {
            const problems = problemsIn(report);
            if (problems.length > 0)
                failed += 1;
            const redirected = report.finalUrl !== "" && report.finalUrl !== report.route;
            print(`${problems.length === 0 ? "ok  " : "FAIL"} ${report.route} [${report.variant}] ${report.screenshot}` +
                (redirected ? ` (ended at ${report.finalUrl})` : ""));
            for (const problem of problems)
                print(`       ${problem}`);
            if (report.consoleWarnings.length > 0) {
                print(`       ${report.consoleWarnings.length} console warning(s), see report.json`);
            }
        }
        const relativeDir = path.relative(process.cwd(), OUTPUT_DIR);
        print(`\n${reports.length - failed} of ${reports.length} page(s) clean. ` +
            `Details: ${relativeDir}/report.json` +
            (given === undefined ? `, server output: ${relativeDir}/server.log` : ""));
        return failed === 0 ? 0 : 1;
    }
    finally {
        await browser.close();
        server.stop();
    }
};
try {
    process.exitCode = await main();
}
catch (error) {
    console.error(messageOf(error));
    process.exitCode = 1;
}
