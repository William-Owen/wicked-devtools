#!/usr/bin/env node
/**
 * `wicked-commit`: asks for the parts of a commit message and commits, so the message always
 * follows Conventional Commits. The project's `commit-msg` hook still checks the result.
 *
 *   wicked-commit             commit what is staged
 *   wicked-commit --all       stage every change (new and deleted files too), then commit;
 *                             nothing is staged until the message is confirmed
 *   … --dry-run               ask, then print the message without staging or committing
 *
 * In a terminal it is a guided form (@clack/prompts): type to filter the kinds of change,
 * Esc or Ctrl+C to cancel. With answers piped in (one a line: type, area, summary, detail,
 * breaking, [what breaks], issues, [confirm]) it reads lines instead; an empty area takes the
 * suggested one and "-" means none.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { styleText } from "node:util";
import * as clack from "@clack/prompts";
import { buildMessage, checkScope, checkSummary, findType, parseIssues, parseNameStatus, parsePorcelain, suggestScope, summaryRoom, TYPES, } from "./message.js";
const dryRun = process.argv.includes("--dry-run");
const all = process.argv.includes("--all");
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
const out = (text) => process.stdout.write(text);
const dim = (text) => styleText("dim", text);
const bold = (text) => styleText("bold", text);
const accent = (text) => styleText("cyan", text);
const good = (text) => styleText("green", text);
const warn = (text) => styleText("yellow", text);
const bad = (text) => styleText("red", text);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).replace(/\n$/, "");
const cancelled = () => {
    if (interactive)
        clack.cancel("Cancelled. Nothing was committed.");
    else
        out(`\n${warn("Cancelled.")} Nothing was committed.\n`);
    process.exit(130);
};
/** A clack answer, or the end of the run when it was cancelled. */
const settle = (answer) => clack.isCancel(answer) ? cancelled() : answer;
// ── What will be committed ──────────────────────────────────────────────────────────────
/** Staged changes, or with `--all` every change in the working tree. */
const changes = () => all
    ? parsePorcelain(git("status", "--porcelain", "--untracked-files=all"))
    : parseNameStatus(git("diff", "--cached", "--name-status"));
const STATUS_COLOUR = { A: good, D: bad, R: accent };
const SHOWN_CHANGES = 12;
const changeLines = (list) => [
    ...list
        .slice(0, SHOWN_CHANGES)
        .map(({ status, file }) => `${(STATUS_COLOUR[status] ?? warn)(status || "M")} ${file}`),
    ...(list.length > SHOWN_CHANGES ? [dim(`… and ${list.length - SHOWN_CHANGES} more`)] : []),
];
const piped = interactive ? undefined : createInterface({ input: process.stdin });
const pipedLines = piped?.[Symbol.asyncIterator]();
const nextLine = async (label) => {
    out(`${label}: `);
    const { value, done } = await pipedLines.next();
    if (done)
        return cancelled();
    out("\n");
    return value.trim();
};
const askPiped = async (label, check) => {
    for (;;) {
        const value = await nextLine(label);
        const problem = check?.(value);
        if (!problem)
            return value;
        out(`  ${bad("✖")} ${problem}\n`);
    }
};
const chooseType = async () => {
    const message = "What kind of change is it?";
    if (!interactive) {
        out(`${message}\n`);
        TYPES.forEach(({ name, meaning }, index) => out(`  ${String(index + 1).padStart(2)}  ${name.padEnd(9)} ${meaning}\n`));
        const answer = await askPiped("Number or name", (value) => findType(value) ? undefined : "Choose one from the list.");
        return findType(answer);
    }
    return settle(await clack.autocomplete({
        message,
        placeholder: "Type to filter: feat, fix, docs…",
        maxItems: TYPES.length,
        options: TYPES.map(({ name, meaning, effect }) => ({
            value: name,
            label: `${name.padEnd(9)} ${meaning}`,
            hint: effect || "not in the changelog",
        })),
        // The type's name, or words in what it means.
        filter: (search, option) => {
            const term = search.trim().toLowerCase();
            return (!term ||
                option.value.startsWith(term) ||
                (option.label ?? "").toLowerCase().includes(term));
        },
    }));
};
const ask = async (options) => {
    const { message, check, ...field } = options;
    if (!interactive)
        return askPiped(message, check);
    const answer = settle(await clack.text({
        ...field,
        message,
        validate: (value) => check?.((value ?? "").trim()),
    }));
    return answer.trim();
};
/** Several lines (Enter twice to finish), or one piped line. */
const askLines = async (message, placeholder) => interactive ? settle(await clack.multiline({ message, placeholder })).trim() : askPiped(message);
const yesNo = async (message, initialValue) => {
    if (!interactive) {
        const answer = await nextLine(`${message} (${initialValue ? "Y/n" : "y/N"})`);
        return answer ? /^y/i.test(answer) : initialValue;
    }
    return settle(await clack.confirm({ message, initialValue }));
};
// ── The form ────────────────────────────────────────────────────────────────────────────
const list = changes();
if (list.length === 0) {
    out(all
        ? "Nothing has changed, so there is nothing to commit.\n"
        : `Nothing is staged. Stage what belongs in the commit (${bold("git add <files>")}), or run ${bold("pnpm commitall")} to commit every change.\n`);
    process.exit(1);
}
const title = `${bold(all ? "Commit everything" : "Commit")} ${dim(`· ${list.length} ${list.length === 1 ? "file" : "files"}`)}`;
if (interactive) {
    clack.intro(title);
    clack.log.message(changeLines(list));
}
else {
    out(`\n${title}\n`);
    for (const line of changeLines(list))
        out(`  ${line}\n`);
    out("\n");
}
const type = await chooseType();
const suggested = suggestScope(list.map(({ file }) => file));
// In a terminal the suggestion is filled in, to keep or clear.
const scopeAnswer = await ask({
    message: "Area",
    placeholder: "such as admin or site · leave empty for none",
    initialValue: suggested,
    check: (value) => (value === "-" ? undefined : checkScope(value)),
});
const scope = scopeAnswer === "-" ? "" : scopeAnswer || (interactive ? "" : suggested);
const room = summaryRoom(type, scope);
const summary = await ask({
    message: `Summary ${dim(`· up to ${room} characters`)}`,
    placeholder: "as an instruction: add PDF export",
    check: (value) => checkSummary(value, room),
});
const detail = await askLines(`Detail ${dim("· optional · Enter twice to finish")}`, "why the change was made, and anything a reviewer should know");
const breaks = await yesNo("Does it break something users rely on?", false);
const breaking = breaks
    ? await ask({
        message: "What breaks",
        placeholder: "and what people should do",
        check: (value) => (value ? undefined : "Say what breaks."),
    })
    : "";
const issues = parseIssues(await ask({ message: `Closes issues ${dim("· optional")}`, placeholder: "such as 12 14" }));
const { header, rest, message } = buildMessage({ type, scope, summary, detail, breaking, issues });
if (interactive) {
    clack.note(`${bold(header)}${rest ? `\n\n${rest}` : ""}`, "Commit message");
}
else {
    const rule = dim("─".repeat(Math.min(process.stdout.columns ?? 72, 72)));
    out(`\n${rule}\n${bold(header)}${rest ? `\n\n${rest}` : ""}\n${rule}\n`);
}
const finish = (text) => (interactive ? clack.outro(text) : out(`${text}\n`));
if (dryRun) {
    finish(dim(`Dry run: nothing was ${all ? "staged or " : ""}committed.`));
    piped?.close();
    process.exit(0);
}
const confirmed = await yesNo(all ? "Stage everything and commit?" : "Commit?", true);
piped?.close();
if (!confirmed) {
    finish(warn("Not committed."));
    process.exit(1);
}
if (all)
    git("add", "--all");
if (interactive)
    clack.outro(`Committing ${dim("· the hooks format, lint and check the message")}`);
// The project's hooks (format, lint, commitlint) run as for any commit.
const { status } = spawnSync("git", ["commit", "--message", message], { stdio: "inherit" });
process.exit(status ?? 1);
