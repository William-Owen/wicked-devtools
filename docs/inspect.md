# `wicked-inspect`: look at the running app

Opens routes of the running app at desktop and mobile sizes, in light and dark schemes, and reports what is wrong: HTTP errors, uncaught page errors, console errors, failed requests, 4xx and 5xx responses, and axe accessibility violations. It takes full-page screenshots of each. It is a working tool for a person or an AI agent checking a change in seconds, not a gate: keep it out of `preflight`.

It starts its own dev server on a free port, so it works without a proxy (portless, say) and inside a sandbox, and stops it afterwards.

## Integrate

```bash
pnpm add -D @playwright/test @axe-core/playwright
pnpm exec playwright install chromium
```

package.json:

```json
{
  "scripts": {
    "inspect": "wicked-inspect"
  }
}
```

Add `.reports/` to `.gitignore`. If the project's dev server isn't Vite, or signs in differently, set the [settings](#settings).

Then document it where agents will read it (AGENTS.md or CLAUDE.md, "Checking your work"): the `pnpm inspect` command, the main routes, which need sign-in, and that output goes to `.reports/inspect/`.

## Use

```
pnpm inspect /                        the home page
pnpm inspect /cart /checkout          several routes
pnpm inspect --auth /account          signed in (see signIn below)
pnpm inspect --quick /                desktop, light scheme only
pnpm inspect --base-url http://127.0.0.1:4173 /   use a server that is already running
```

`INSPECT_BASE_URL` does the same as `--base-url`.

It prints one line per page (`ok` or `FAIL`, the route, the variant and the screenshot) with its problems under it, then a summary. It exits 1 when any page has a problem. Console warnings are counted but are not problems. Everything is in the output folder:

```
.reports/inspect/
  <route>/<viewport>-<scheme>.png   full-page screenshots (desktop-light, …, mobile-dark)
  report.json                       per page: status, title, final URL, errors, requests, axe
  server.log                        everything the dev server printed
```

The folder is emptied at the start of each run.

## Settings

Defaults, then package.json, then the command line:

```json
{
  "wicked-devtools": {
    "inspect": {
      "server": "pnpm exec vite dev --host 127.0.0.1 --port {port} --strictPort",
      "signIn": "tests/e2e/sign-in.ts",
      "out": ".reports/inspect"
    }
  }
}
```

| Setting  | Flag        | Default                                                          | What it is                                                                                                                        |
| -------- | ----------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `server` | `--server`  | `pnpm exec vite dev --host 127.0.0.1 --port {port} --strictPort` | A shell command that starts the dev server on `{port}`, bound to 127.0.0.1. It must contain `{port}`. `PORTLESS=0` is set for it. |
| `signIn` | `--sign-in` | `tests/e2e/sign-in.ts`                                           | A module exporting `signIn(page)`, which signs in through the UI. Loaded only with `--auth`. Share it with the end-to-end tests.  |
| `out`    | `--out`     | `.reports/inspect`                                               | The output folder.                                                                                                                |

The sign-in module, for example:

```ts
import type { Page } from "@playwright/test";

export const signIn = async (page: Page): Promise<void> => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("dev@site.example");
  await page.getByLabel("Password").fill("dev-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/");
};
```

It runs once; the signed-in state is reused for every page.

## Check the wiring

```bash
pnpm inspect --quick /
```

It must start the server, print `ok` or `FAIL` for `/ [desktop-light]` and write `.reports/inspect/index/desktop-light.png`. If the server doesn't come up within 60 seconds, read `.reports/inspect/server.log`.
