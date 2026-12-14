# `wicked-commit`: the commit form

Asks for the parts of a commit message, writes it in the Conventional Commits form and commits. The project's `commit-msg` hook ([hooks](hooks.md)) still checks the result, so this is a convenience, not the enforcement.

## Integrate

Install the package ([install](install.md)), then add to package.json:

```json
{
  "scripts": {
    "commit": "wicked-commit",
    "commitall": "wicked-commit --all"
  }
}
```

If the project has its own commit script (a `scripts/commit.ts`, commitizen, `cz-*`), remove it.

For AI agents, add a line to the project's CLAUDE.md or AGENTS.md: commits follow Conventional Commits and are best made with `pnpm commit` or `pnpm commitall`, with answers piped in a line at a time (below).

## Use

```
pnpm commit              commit what is staged
pnpm commitall           stage every change (new and deleted files too), then commit;
                         nothing is staged until the message is confirmed
pnpm commit --dry-run    ask, then print the message without staging or committing
```

In a terminal it is a guided form:

1. **Type**: type to filter the list (`fi` → `fix`; words in the descriptions match too). The highlighted type shows its effect on the release: Added, Fixed, Changed, or not in the changelog.
2. **Area** (the scope): filled in from the folder most changed files are in, under `apps/`, `packages/`, `plugins/`, `themes/`, `libs/`, `services/`, `modules/` or `tools/`. Clear it for none. Lower-case letters, numbers, `/` and `-`.
3. **Summary**: must fit in commitlint's 100-character header beside the prefix. A capital first letter (unless an acronym) and a trailing full stop are fixed for you.
4. **Detail**: optional, several lines, Enter twice to finish. Line breaks are kept; long lines wrap at 100 characters.
5. **Breaking?** If yes, what breaks and what people should do; it becomes a `BREAKING CHANGE:` footer and a `!` in the header.
6. **Closes issues**: `12 14` or `#12, #14` become `Closes #12` footers.
7. The message is shown in a box, then **Commit?**

Esc or Ctrl+C cancels at any point, with nothing staged or committed.

## Piped answers

When stdin is not a terminal (a script, or an AI agent), it reads one answer a line, in this order:

| Line        | Answer                                                |
| ----------- | ----------------------------------------------------- |
| type        | a name (`fix`) or its menu number (`2`)               |
| area        | empty for the suggested one, `-` for none             |
| summary     |                                                       |
| detail      | one line, or empty                                    |
| breaking    | `y` or `n` (empty is `n`)                             |
| what breaks | only after `y`                                        |
| issues      | such as `12 14`, or empty                             |
| confirm     | `y` or `n` (empty is `y`); not asked with `--dry-run` |

```bash
printf 'fix\n\nhandle empty titles\n\nn\n12\ny\n' | pnpm commit
```

An answer that fails a check is reported, and the next line is read in its place.

## Check the wiring

```bash
printf 'docs\n-\ncheck the commit form\n\nn\n\n' | pnpm commitall --dry-run
```

It must print `docs: check the commit form` and commit nothing.
