#!/usr/bin/env node
/**
 * `wicked-gate`: remembers which files have passed the checks, so a push (or a second
 * `pnpm preflight`) doesn't repeat checks that already passed on exactly the same files.
 *
 *   wicked-gate begin            note the files the checks are about to run on
 *   wicked-gate record <kind>    the checks passed: remember those files
 *                                (kind: `full` for preflight, `changed` for pre-push)
 *   wicked-gate hit              exit 0 when the files in HEAD have already passed
 *                                (or HEAD is a release commit on files that had)
 *   wicked-gate passed           exit 0 when the files on disk have already passed everything:
 *                                `pnpm preflight` asks before it starts
 *
 * Files are identified by a Git tree hash, so a reworded, amended or rebased commit with the
 * same contents still counts. Anything that goes wrong here means "run the checks": `begin`
 * and `record` never fail, and `hit` exits 1 unless it is sure. `GATE_FORCE=1` always runs
 * the checks.
 *
 * Settings, all optional, in the project's package.json (docs/gate.md):
 *
 *   "wicked-devtools": { "gate": { "base": "origin/main", "releaseFiles": ["CHANGELOG.md"] } }
 *
 * The files listed under `wicked-devtools.version` (docs/version.md) count as release files
 * as well.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { versionTargets } from "./version-files.ts";

/** How many passes to remember: enough to move between a few branches without losing one. */
const KEEP = 20;

type Settings = { base: string; releaseFiles: string[] };

const DEFAULTS: Settings = { base: "origin/main", releaseFiles: ["CHANGELOG.md", "package.json"] };

type Pass = { tree: string; kind: string; runtime: string };

const git = (args: string[], env: NodeJS.ProcessEnv = {}): string =>
  execFileSync("git", args, {
    encoding: "utf8",
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

/**
 * The project's settings, from the package.json at the top of the repository. The files
 * `wicked-version` writes are release files too.
 */
const settings = (): Settings => {
  const file = resolve(git(["rev-parse", "--show-toplevel"]), "package.json");
  if (!existsSync(file)) return DEFAULTS;
  const manifest = JSON.parse(readFileSync(file, "utf8")) as {
    "wicked-devtools"?: { gate?: Partial<Settings> };
  };
  const chosen = { ...DEFAULTS, ...manifest["wicked-devtools"]?.gate };
  const versionFiles = versionTargets(manifest).map((target) => target.file);
  return { ...chosen, releaseFiles: [...new Set([...chosen.releaseFiles, ...versionFiles])] };
};

/** A file in Git's own directory: never committed, and separate for each worktree. */
const gitFile = (name: string): string => resolve(git(["rev-parse", "--git-path", name]));

/** The same files can pass under one Node and fail under another. */
const runtime = `node ${process.version} ${process.platform}-${process.arch}`;

/**
 * The tree hash of the files on disk: staged, unstaged and untracked (but not ignored), which
 * is what the checks read. It is built in a scratch copy of the index, so nothing gets staged.
 */
const workingTree = (): string => {
  const scratch = gitFile(`gate-index-${process.pid}`);
  try {
    const index = gitFile("index");
    // Starting from the real index lets Git skip re-hashing files that haven't changed.
    if (existsSync(index)) {
      copyFileSync(index, scratch);
      // Git re-hashes a file whose stat looks unchanged when it isn't older than the index
      // ("racy" files: changed in the same second the index was written). The copy must keep
      // the index's time, rounded down, or a same-size edit made that second goes unseen.
      const { atimeMs, mtimeMs } = statSync(index);
      utimesSync(scratch, Math.floor(atimeMs) / 1000, Math.floor(mtimeMs) / 1000);
    }
    const env = { GIT_INDEX_FILE: scratch };
    git(["add", "--all"], env);
    return git(["write-tree"], env);
  } finally {
    rmSync(scratch, { force: true });
    rmSync(`${scratch}.lock`, { force: true });
  }
};

/**
 * `changed` passes ran only the tests that import what differs from the base, so they hold
 * only while the base is where it was.
 */
const changedKind = (): string => `changed:${git(["rev-parse", "--verify", settings().base])}`;

const readPasses = (): Pass[] => {
  const file = gitFile("gate-passed");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((fields) => fields.length === 3)
    .map(([tree, kind, ranOn]) => ({ tree, kind, runtime: ranOn }) as Pass);
};

const begin = (): void => {
  writeFileSync(gitFile("gate-pending"), workingTree());
};

const record = (kind: string): void => {
  if (kind !== "full" && kind !== "changed") throw new Error(`unknown kind "${kind}"`);
  const pending = gitFile("gate-pending");
  if (!existsSync(pending)) return;
  const before = readFileSync(pending, "utf8");
  rmSync(pending, { force: true });
  if (before !== workingTree()) {
    console.error("gate: files changed while the checks ran, so this pass isn't remembered");
    return;
  }
  const pass: Pass = { tree: before, kind: kind === "full" ? "full" : changedKind(), runtime };
  const same = (other: Pass) =>
    other.tree === pass.tree && other.kind === pass.kind && other.runtime === pass.runtime;
  const passes = [...readPasses().filter((other) => !same(other)), pass].slice(-KEEP);
  writeFileSync(
    gitFile("gate-passed"),
    passes.map((each) => `${each.tree}\t${each.kind}\t${each.runtime}\n`).join(""),
  );
};

/** These files passed everything (`pnpm preflight`), under this Node. */
const passedFull = (tree: string): boolean =>
  readPasses().some(
    (pass) => pass.tree === tree && pass.kind === "full" && pass.runtime === runtime,
  );

/**
 * HEAD is a release commit on files that had passed everything: its parent's files have a
 * full pass, and it changes nothing but the release files (the version and the changelog).
 * `pnpm release` runs `pnpm preflight` and then pushes this commit, so the checks would only
 * run twice over.
 */
const releaseOfPassed = (): boolean => {
  if (!passedFull(git(["rev-parse", "HEAD~1^{tree}"]))) return false;
  const { releaseFiles } = settings();
  const changed = git(["diff", "--name-only", "HEAD~1", "HEAD"]).split("\n").filter(Boolean);
  return changed.length > 0 && changed.every((file) => releaseFiles.includes(file));
};

const hit = (): boolean => {
  if (process.env.GATE_FORCE === "1") return false;
  const tree = git(["rev-parse", "HEAD^{tree}"]);
  const passes = readPasses().filter((pass) => pass.tree === tree && pass.runtime === runtime);
  if (passes.some((pass) => pass.kind === "full")) return true;
  // Without the base ref (a fresh clone with no remote, say) only a full pass counts.
  try {
    const kind = changedKind();
    if (passes.some((pass) => pass.kind === kind)) return true;
  } catch {
    // Fall through.
  }
  return releaseOfPassed();
};

/** `pnpm preflight` asks before it starts: have the files on disk already passed all of it? */
const passed = (): boolean => process.env.GATE_FORCE !== "1" && passedFull(workingTree());

const [command, argument] = process.argv.slice(2);

if (command === "hit" || command === "passed") {
  let skip = false;
  try {
    skip = command === "hit" ? hit() : passed();
  } catch {
    // Not sure, so the checks run.
  }
  if (skip) {
    console.error(
      command === "hit"
        ? "gate: the files in HEAD already passed, so the checks are skipped (GATE_FORCE=1 runs them)"
        : "gate: these files already passed preflight, so it is skipped (GATE_FORCE=1 pnpm preflight runs it)",
    );
  }
  process.exit(skip ? 0 : 1);
} else if (command === "begin" || command === "record") {
  try {
    if (command === "begin") begin();
    else record(argument ?? "");
  } catch (error) {
    // The checks themselves are unaffected: this pass just isn't remembered.
    console.error(`gate: ${command} failed, so this pass isn't remembered:`, error);
  }
} else {
  console.error("usage: wicked-gate begin | record <full|changed> | hit | passed");
  process.exit(2);
}
