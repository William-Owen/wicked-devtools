#!/usr/bin/env node
/**
 * `wicked-release-check`: runs before every release, from the `before:init` hook in the shared
 * release-it config (as `pnpm release:check`).
 *
 * 1. Lints every commit since the last release with commitlint. This catches commits made
 *    with `--no-verify`.
 * 2. Stops the release when none of those commits is user-visible. Otherwise the conventional
 *    changelog preset would cut a patch release for hidden-only commits.
 *
 * Options:
 *   --match <glob>  Tags that mark a release. Default: v*
 *   --since <sha>   The last commit before Conventional Commits were adopted. Used when there
 *                   is no release tag yet, or when the latest tag is older than this commit.
 */
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { isUserVisible } from "./message.ts";

const { values } = parseArgs({
  options: {
    match: { type: "string" },
    since: { type: "string" },
  },
});

const tagPattern = values.match ?? "v*";
const since = values.since;

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();

const gitSucceeds = (...args: string[]): boolean => {
  try {
    execFileSync("git", args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

const findLastTag = (): string | undefined => {
  try {
    return git("describe", "--tags", "--abbrev=0", "--match", tagPattern);
  } catch {
    return undefined;
  }
};

const fail = (message: string): never => {
  console.error(`release:check: ${message}`);
  process.exit(1);
};

const lastTag = findLastTag();

const pickStart = (): string => {
  if (lastTag && since) {
    return gitSucceeds("merge-base", "--is-ancestor", lastTag, since) ? since : lastTag;
  }
  return (
    lastTag ??
    since ??
    fail(
      `No tag matching "${tagPattern}" and no --since baseline. ` +
        "Pass --since <sha of the last commit before Conventional Commits were adopted>.",
    )
  );
};

const start = pickStart();

execFileSync("pnpm", ["exec", "commitlint", "--from", start, "--to", "HEAD"], {
  stdio: "inherit",
});

const messages = git("log", `${start}..HEAD`, "--format=%B%x00").split("\0");

if (!messages.some(isUserVisible)) {
  fail(`No user-visible commits since ${start}. Nothing to release.`);
}
