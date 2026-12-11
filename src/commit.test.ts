/**
 * Runs the real `wicked-commit` against a throwaway repository, with answers piped in a line
 * at a time (the non-terminal path).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const CLI = join(import.meta.dirname, "commit.ts");

let repo: string;
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();

const run = (answers: string[], ...args: string[]) =>
  spawnSync("node", [CLI, ...args], {
    cwd: repo,
    input: `${answers.join("\n")}\n`,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "wicked-commit-"));
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  mkdirSync(join(repo, "apps/admin"), { recursive: true });
  writeFileSync(join(repo, "apps/admin/page.ts"), "export {};\n");
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe("wicked-commit", () => {
  it("says when nothing is staged", () => {
    const result = run([]);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/Nothing is staged/);
  });

  it("commits what is staged, taking the suggested area", () => {
    git("add", "--all");
    // type, area (Enter: suggested), summary, detail, breaking, issues, confirm
    const result = run(["fix", "", "Fix the page title.", "It was blank.", "n", "#7", "y"]);
    expect(result.status).toBe(0);
    expect(git("log", "-1", "--format=%B")).toBe(
      "fix(admin): fix the page title\n\nIt was blank.\n\nCloses #7",
    );
  });

  it("re-asks a refused answer on the next line", () => {
    git("add", "--all");
    const result = run(["bogus", "1", "Not Valid", "-", "", "add a page", "", "n", "", "y"]);
    expect(result.stdout).toMatch(/Choose one from the list/);
    expect(result.stdout).toMatch(/Lower-case letters/);
    expect(result.stdout).toMatch(/A summary is needed/);
    expect(git("log", "-1", "--format=%B")).toBe("feat: add a page");
  });

  it("stages everything with --all, and nothing on a dry run", () => {
    const dry = run(["docs", "-", "explain setup", "", "y", "it moved", ""], "--all", "--dry-run");
    expect(dry.status).toBe(0);
    expect(dry.stdout).toMatch(/docs!: explain setup\n\nBREAKING CHANGE: it moved/);
    expect(git("status", "--porcelain")).toBe("?? apps/");

    const real = run(["chore", "-", "add the admin page", "", "n", "", "y"], "--all");
    expect(real.status).toBe(0);
    expect(git("status", "--porcelain")).toBe("");
    expect(git("log", "-1", "--format=%s")).toBe("chore: add the admin page");
  });

  it("commits nothing when the confirmation is declined", () => {
    git("add", "--all");
    const result = run(["fix", "", "fix it", "", "n", "", "n"]);
    expect(result.status).toBe(1);
    expect(spawnSync("git", ["rev-parse", "HEAD"], { cwd: repo }).status).not.toBe(0);
  });
});
