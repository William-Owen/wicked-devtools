/**
 * Runs the real `wicked-gate` against a throwaway repository.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const CLI = join(import.meta.dirname, "gate.ts");

let repo: string;
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const gate = (...args: string[]) =>
  spawnSync("node", [CLI, ...args], { cwd: repo, encoding: "utf8", env: { ...process.env } });
const commit = (message: string) => {
  git("add", "--all");
  git("commit", "-q", "-m", message);
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "wicked-gate-"));
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  writeFileSync(join(repo, "package.json"), '{ "name": "demo", "version": "1.0.0" }\n');
  writeFileSync(join(repo, "a.ts"), "export const a = 1;\n");
  commit("feat: start");
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe("wicked-gate", () => {
  it("misses until a full pass is recorded, then hits for the same files", () => {
    expect(gate("hit").status).toBe(1);
    expect(gate("passed").status).toBe(1);

    gate("begin");
    gate("record", "full");

    expect(gate("passed").status).toBe(0);
    const hit = gate("hit");
    expect(hit.status).toBe(0);
    expect(hit.stderr).toMatch(/already passed/);
  });

  it("misses once the files change, and GATE_FORCE=1 always misses", () => {
    gate("begin");
    gate("record", "full");

    writeFileSync(join(repo, "a.ts"), "export const a = 2;\n");
    expect(gate("passed").status).toBe(1);

    git("checkout", "--", "a.ts");
    const forced = spawnSync("node", [CLI, "passed"], {
      cwd: repo,
      env: { ...process.env, GATE_FORCE: "1" },
    });
    expect(forced.status).toBe(1);
  });

  it("does not remember a pass when the files changed while the checks ran", () => {
    gate("begin");
    writeFileSync(join(repo, "b.ts"), "export const b = 1;\n");
    const record = gate("record", "full");
    expect(record.stderr).toMatch(/files changed while the checks ran/);
    expect(gate("passed").status).toBe(1);
  });

  it("lets a release commit through when only the release files changed", () => {
    gate("begin");
    gate("record", "full");
    writeFileSync(join(repo, "package.json"), '{ "name": "demo", "version": "1.1.0" }\n');
    writeFileSync(join(repo, "CHANGELOG.md"), "# Changelog\n");
    commit("chore(release): v1.1.0");
    expect(gate("hit").status).toBe(0);
  });

  it("takes its release files from package.json", () => {
    writeFileSync(
      join(repo, "package.json"),
      '{ "name": "demo", "version": "1.0.0", "wicked-devtools": { "gate": { "releaseFiles": ["package.json", "VERSION"] } } }\n',
    );
    commit("chore: configure the gate");
    gate("begin");
    gate("record", "full");

    // CHANGELOG.md is not one of this project's release files.
    writeFileSync(join(repo, "VERSION"), "1.1.0\n");
    writeFileSync(join(repo, "CHANGELOG.md"), "# Changelog\n");
    commit("chore(release): v1.1.0");
    expect(gate("hit").status).toBe(1);

    git("reset", "-q", "--hard", "HEAD~1");
    git("clean", "-qfd");
    writeFileSync(join(repo, "VERSION"), "1.1.0\n");
    commit("chore(release): v1.1.0");
    expect(gate("hit").status).toBe(0);
  });

  it("counts the files wicked-version writes as release files", () => {
    writeFileSync(
      join(repo, "package.json"),
      '{ "name": "demo", "version": "1.0.0", "wicked-devtools": { "version": { "files": [{ "file": "src/version.ts", "match": "\\"{version}\\"" }] } } }\n',
    );
    mkdirSync(join(repo, "src"));
    writeFileSync(join(repo, "src/version.ts"), 'export const v = "1.0.0";\n');
    commit("chore: keep the version in the app");
    gate("begin");
    gate("record", "full");

    writeFileSync(join(repo, "src/version.ts"), 'export const v = "1.1.0";\n');
    writeFileSync(join(repo, "CHANGELOG.md"), "# Changelog\n");
    commit("chore(release): v1.1.0");
    expect(gate("hit").status).toBe(0);
  });

  it("explains its usage", () => {
    const result = gate("nonsense");
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/usage: wicked-gate/);
  });
});
