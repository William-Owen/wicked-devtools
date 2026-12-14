import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  emptyReport,
  INSPECT_DEFAULTS,
  problemsIn,
  resolveSettings,
  serverCommand,
  slugFor,
} from "./inspect-report.ts";

describe("settings", () => {
  it("takes the defaults, then package.json, then the command line", () => {
    expect(resolveSettings(undefined, {})).toEqual(INSPECT_DEFAULTS);
    const manifest = { "wicked-devtools": { inspect: { server: "a {port}", out: "x" } } };
    expect(resolveSettings(manifest, { out: "y", signIn: undefined })).toEqual({
      server: "a {port}",
      signIn: INSPECT_DEFAULTS.signIn,
      out: "y",
    });
  });

  it("puts the port into the server command, which must ask for it", () => {
    expect(serverCommand("vite --port {port}", 4321)).toBe("vite --port 4321");
    expect(() => serverCommand("vite", 4321)).toThrow(/must contain \{port\}/);
  });
});

describe("reports", () => {
  it("names a route's folder", () => {
    expect(slugFor("/")).toBe("index");
    expect(slugFor("/cart/items?x=1")).toBe("cart-items-x-1");
  });

  it("lists problems, but not console warnings", () => {
    const clean = emptyReport("/", "desktop-light", "a.png");
    clean.status = 200;
    clean.consoleWarnings.push("deprecated");
    expect(problemsIn(clean)).toEqual([]);

    const broken = emptyReport("/", "desktop-light", "a.png");
    broken.status = 500;
    broken.pageErrors.push("TypeError: x is undefined\n    at main.js:1");
    broken.axeViolations.push({
      id: "image-alt",
      impact: "critical",
      help: "Alt",
      targets: ["img"],
    });
    expect(problemsIn(broken)).toEqual([
      "HTTP 500",
      "page error: TypeError: x is undefined",
      "axe critical: image-alt - Alt (1 element(s))",
    ]);
  });
});

describe("wicked-inspect", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "wicked-inspect-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("starts the server, inspects each route and reports what is wrong", () => {
    const server = `node ${join(import.meta.dirname, "fixtures/server.ts")} --port {port}`;
    const result = spawnSync(
      "node",
      [join(import.meta.dirname, "inspect.ts"), "--quick", "--server", server, "/", "/broken"],
      { cwd: dir, encoding: "utf8", timeout: 90_000 },
    );

    expect(result.stdout).toMatch(/^ok {3}\/ \[desktop-light\]/m);
    expect(result.stdout).toMatch(/^FAIL \/broken \[desktop-light\]/m);
    expect(result.stdout).toMatch(/console error: something broke/);
    expect(result.stdout).toMatch(/bad response: 404 GET \/missing.png/);
    expect(result.stdout).toMatch(/axe critical: image-alt/);
    expect(result.stdout).toMatch(/1 of 2 page\(s\) clean/);
    expect(result.status).toBe(1);

    const out = join(dir, ".reports/inspect");
    expect(existsSync(join(out, "index/desktop-light.png"))).toBe(true);
    expect(existsSync(join(out, "broken/desktop-light.png"))).toBe(true);
    const report = JSON.parse(readFileSync(join(out, "report.json"), "utf8")) as unknown[];
    expect(report).toHaveLength(2);
  }, 120_000);
});
