import { describe, expect, it } from "vitest";
import {
  buildMessage,
  checkScope,
  checkSummary,
  findType,
  isUserVisible,
  parseIssues,
  parseNameStatus,
  parsePorcelain,
  suggestScope,
  summaryRoom,
  tidySummary,
  wrap,
} from "./message.ts";

describe("findType", () => {
  it("takes a name or a menu number", () => {
    expect(findType("fix")).toBe("fix");
    expect(findType(" FEAT ")).toBe("feat");
    expect(findType("2")).toBe("fix");
    expect(findType("11")).toBeUndefined();
    expect(findType("feature")).toBeUndefined();
  });
});

describe("reading changes", () => {
  it("reads porcelain status, treating untracked files as added", () => {
    expect(parsePorcelain(" M src/a.ts\n?? new.ts\nD  gone.ts\n")).toEqual([
      { status: "M", file: "src/a.ts" },
      { status: "A", file: "new.ts" },
      { status: "D", file: "gone.ts" },
    ]);
  });

  it("reads name-status, keeping a rename's new path", () => {
    expect(parseNameStatus("M\tsrc/a.ts\nR100\told.ts\tnew.ts")).toEqual([
      { status: "M", file: "src/a.ts" },
      { status: "R", file: "new.ts" },
    ]);
  });
});

describe("suggestScope", () => {
  it("names the area that clearly holds most of the change", () => {
    expect(
      suggestScope(["apps/admin/a.ts", "apps/admin/b.ts", "packages/ui/c.ts", "README.md"]),
    ).toBe("admin");
    expect(suggestScope(["libs/core/index.ts"])).toBe("core");
  });

  it("suggests nothing on a tie or outside the area folders", () => {
    expect(suggestScope(["apps/admin/a.ts", "apps/site/b.ts"])).toBe("");
    expect(suggestScope(["src/index.ts", "README.md"])).toBe("");
  });
});

describe("checks", () => {
  it("allows empty or lower-case scopes", () => {
    expect(checkScope("")).toBeUndefined();
    expect(checkScope("admin/media-2")).toBeUndefined();
    expect(checkScope("Admin")).toMatch(/Lower-case/);
  });

  it("needs a summary that fits beside the prefix", () => {
    const room = summaryRoom("feat", "admin");
    expect(room).toBe(100 - "feat(admin)!: ".length);
    expect(checkSummary("  ", room)).toBe("A summary is needed.");
    expect(checkSummary("x".repeat(room), room)).toBeUndefined();
    expect(checkSummary("x".repeat(room + 3), room)).toBe("3 characters too long.");
  });
});

describe("tidySummary", () => {
  it("lower-cases the first word and drops a full stop", () => {
    expect(tidySummary("Add PDF export.")).toBe("add PDF export");
  });

  it("keeps acronyms", () => {
    expect(tidySummary("PDF export")).toBe("PDF export");
  });
});

describe("wrap", () => {
  it("wraps long lines at 100 characters and keeps typed line breaks", () => {
    const long = Array.from({ length: 30 }, () => "word").join(" ");
    const wrapped = wrap(`${long}\n\n\n- a point`);
    for (const line of wrapped.split("\n")) expect(line.length).toBeLessThanOrEqual(100);
    expect(wrapped).toMatch(/\n\n- a point$/);
    expect(wrapped).not.toMatch(/\n{3}/);
  });
});

describe("parseIssues", () => {
  it("keeps only issue numbers", () => {
    expect(parseIssues("#12, 14 abc")).toEqual(["12", "14"]);
    expect(parseIssues("")).toEqual([]);
  });
});

describe("buildMessage", () => {
  it("writes a header alone when there is nothing more", () => {
    expect(
      buildMessage({
        type: "docs",
        scope: "",
        summary: "fix typos",
        detail: "",
        breaking: "",
        issues: [],
      }).message,
    ).toBe("docs: fix typos");
  });

  it("adds the detail, a breaking change and the issues it closes", () => {
    const { header, message } = buildMessage({
      type: "feat",
      scope: "api",
      summary: "Drop the v1 routes.",
      detail: "They were deprecated a year ago.",
      breaking: "the /v1 routes are gone; use /v2",
      issues: ["12", "14"],
    });
    expect(header).toBe("feat(api)!: drop the v1 routes");
    expect(message).toBe(
      [
        "feat(api)!: drop the v1 routes",
        "",
        "They were deprecated a year ago.",
        "",
        "BREAKING CHANGE: the /v1 routes are gone; use /v2",
        "Closes #12",
        "Closes #14",
      ].join("\n"),
    );
  });
});

describe("isUserVisible", () => {
  it("is true for changelog types and breaking changes only", () => {
    expect(isUserVisible("feat: add export")).toBe(true);
    expect(isUserVisible("fix(api): handle 404")).toBe(true);
    expect(isUserVisible("chore!: drop Node 20")).toBe(true);
    expect(isUserVisible("refactor: tidy\n\nBREAKING CHANGE: renamed")).toBe(true);
    expect(isUserVisible("docs: readme")).toBe(false);
    expect(isUserVisible("chore(release): v1.0.0")).toBe(false);
  });
});
