/**
 * Runs the shared release-it config's commit types through the real changelog preset, so an
 * option the preset stops reading (it renamed `hidden` to `effect` in v10) fails here.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import createPreset, { type CommitType } from "conventional-changelog-conventionalcommits";
import { describe, expect, it } from "vitest";

/** The parts of the preset used here: its declarations type the whole preset as `{}`. */
type Preset = {
  writer: { transform: (commit: object, context: object) => { type: string } | undefined };
  whatBump: (commits: object[]) => { level: number } | null;
};

const config = JSON.parse(
  readFileSync(join(import.meta.dirname, "../config/release-it.json"), "utf8"),
) as {
  plugins: Record<string, { preset: { name: string; types: CommitType[] } }>;
};
const { types } = config.plugins["@release-it/conventional-changelog"]!.preset;
const preset = createPreset({ types }) as Preset;

const HIDDEN = ["refactor", "build", "ci", "docs", "test", "style", "chore"];

const commit = (type: string, subject = `a ${type} change`) => ({
  type,
  scope: null,
  subject,
  header: `${type}: ${subject}`,
  body: null,
  footer: null,
  notes: [],
  references: [],
  mentions: [],
  revert: null,
  merge: null,
  hash: "1234567890abcdef",
});

const context = { host: "https://github.com", owner: "acme", repository: "app" };

describe("the shared release-it config", () => {
  it("leaves every hidden type out of the changelog", () => {
    const listed = HIDDEN.filter((type) => preset.writer.transform(commit(type), context));
    expect(listed).toEqual([]);
  });

  it("lists user-visible types under their sections", () => {
    expect(preset.writer.transform(commit("feat"), context)).toMatchObject({ type: "Added" });
    expect(preset.writer.transform(commit("fix"), context)).toMatchObject({ type: "Fixed" });
    expect(preset.writer.transform(commit("perf"), context)).toMatchObject({ type: "Changed" });
  });

  it("doesn't bump the version for hidden commits alone", () => {
    expect(preset.whatBump(HIDDEN.map((type) => commit(type)))).toBeNull();
  });

  it("bumps minor for a feature and patch for a fix, whatever hidden commits come with them", () => {
    const hidden = HIDDEN.map((type) => commit(type));
    expect(preset.whatBump([...hidden, commit("feat")])?.level).toBe(1);
    expect(preset.whatBump([...hidden, commit("fix")])?.level).toBe(2);
  });
});
