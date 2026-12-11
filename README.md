# wicked-devtools

Shared commit and release tooling for my pnpm projects, kept in one place:

- **`wicked-commit`**: a guided form that writes a Conventional Commits message and commits (`pnpm commit`, `pnpm commitall`).
- **`wicked-release-check`**: the pre-release check that lints the commits since the last release and stops when none of them is user-visible (`pnpm release:check`).
- **Shared configs** for commitlint, lefthook (pre-commit and `commit-msg` hooks) and release-it, which each project extends.

Projects install it straight from GitHub at a release tag, so each one is pinned to a version in its lockfile and updates when you choose.

- [Using it in a project](docs/usage.md): install, wire up, update.
- [Working on it](docs/development.md): change, test and release this package.
