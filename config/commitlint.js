/**
 * The shared commitlint rules. A project's commitlint.config.ts extends this file by path
 * (commitlint rewrites bare package names in `extends`, so a package subpath cannot be used):
 *
 *   export default { extends: ["./node_modules/wicked-devtools/config/commitlint.js"] };
 *
 * @type {import("@commitlint/types").UserConfig}
 */
export default {
  extends: ["@commitlint/config-conventional"],
};
