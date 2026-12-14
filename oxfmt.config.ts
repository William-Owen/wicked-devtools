import { defineConfig } from "oxfmt";
import shared from "./config/oxfmt.json" with { type: "json" };

export default defineConfig({
  ...shared,
  // The sandbox's placeholder files, which are not part of this repo.
  ignorePatterns: [...shared.ignorePatterns, ".claude/**", ".mcp.json"],
});
