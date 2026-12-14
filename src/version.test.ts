/**
 * The version matching rules, then the real `wicked-version` against a throwaway project.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isVersion, patternFor, setVersion, versionTargets } from "./version-files.ts";

describe("version files", () => {
  it("accepts release and pre-release versions only", () => {
    expect(isVersion("1.2.3")).toBe(true);
    expect(isVersion("2.0.0-beta.1")).toBe(true);
    expect(isVersion("v1.2.3")).toBe(false);
    expect(isVersion("1.2")).toBe(false);
  });

  it("replaces only the first match, keeping the text around it", () => {
    const source = '{ "version": "1.0.0", "deps": { "x": { "version": "9.9.9" } } }';
    expect(setVersion(source, '"version": "{version}"', "1.1.0")).toBe(
      '{ "version": "1.1.0", "deps": { "x": { "version": "9.9.9" } } }',
    );
  });

  it("lets whitespace in the match cover line breaks", () => {
    const source = '{\n  "title": "Demo API",\n  "version": "1.0.0"\n}\n';
    expect(setVersion(source, '"title": "Demo API", "version": "{version}"', "2.0.0")).toBe(
      '{\n  "title": "Demo API",\n  "version": "2.0.0"\n}\n',
    );
  });

  it("treats the match as text, not a pattern", () => {
    expect(setVersion("const v = (1.0.0);", "const v = ({version});", "1.0.1")).toBe(
      "const v = (1.0.1);",
    );
    expect(setVersion("const v = 1.0.0;", "const v = ({version});", "1.0.1")).toBeUndefined();
  });

  it("needs {version} exactly once", () => {
    expect(() => patternFor('"version": "1"')).toThrow(/exactly once/);
    expect(() => patternFor("{version}-{version}")).toThrow(/exactly once/);
  });

  it("always writes package.json, unless the project lists it itself", () => {
    expect(versionTargets({}).map((target) => target.file)).toEqual(["package.json"]);
    const own = { file: "package.json", match: '"appVersion": "{version}"' };
    const other = { file: "src/version.ts", match: '"{version}"' };
    expect(versionTargets({ "wicked-devtools": { version: { files: [other] } } })).toEqual([
      { file: "package.json", match: '"version": "{version}"' },
      other,
    ]);
    expect(versionTargets({ "wicked-devtools": { version: { files: [own, other] } } })).toEqual([
      own,
      other,
    ]);
  });
});

const CLI = join(import.meta.dirname, "version.ts");

let project: string;
const run = (...args: string[]) =>
  spawnSync("node", [CLI, ...args], { cwd: project, encoding: "utf8" });
const read = (file: string) => readFileSync(join(project, file), "utf8");

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "wicked-version-"));
  mkdirSync(join(project, "src"));
  writeFileSync(
    join(project, "package.json"),
    `${JSON.stringify(
      {
        name: "demo",
        version: "1.0.0",
        "wicked-devtools": {
          version: {
            files: [{ file: "src/version.ts", match: 'export const APP_VERSION = "{version}";' }],
          },
        },
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(project, "src/version.ts"), 'export const APP_VERSION = "1.0.0";\n');
});

afterEach(() => rmSync(project, { recursive: true, force: true }));

describe("wicked-version", () => {
  it("writes the version into package.json and every listed file", () => {
    const result = run("1.2.0");
    expect(result.status).toBe(0);
    expect(JSON.parse(read("package.json")).version).toBe("1.2.0");
    expect(read("src/version.ts")).toBe('export const APP_VERSION = "1.2.0";\n');
    expect(result.stdout).toMatch(/1\.2\.0 → src\/version\.ts/);
  });

  it("changes nothing when one of the files no longer matches", () => {
    writeFileSync(join(project, "src/version.ts"), "export const APP_VERSION = '1.0.0';\n");
    const result = run("1.2.0");
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/no version to set in src\/version\.ts/);
    expect(JSON.parse(read("package.json")).version).toBe("1.0.0");
  });

  it("refuses something that is not a version", () => {
    const result = run("v1.2.0");
    expect(result.status).toBe(64);
    expect(result.stderr).toMatch(/usage: wicked-version/);
  });
});
