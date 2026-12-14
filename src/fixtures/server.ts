/**
 * A tiny site for the `wicked-inspect` tests: `/` is clean, `/broken` has a console error, a
 * missing image and an image without alt text. Started as `node server.ts --port <port>`.
 */
import { createServer } from "node:http";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { port: { type: "string" } } });

const page = (title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><main><h1>${title}</h1>${body}</main></body></html>`;

const PAGES: Record<string, string> = {
  "/": page("Home", "<p>All fine.</p>"),
  "/broken": page(
    "Broken",
    `<img src="/missing.png"><script>console.error("something broke")</script>`,
  ),
};

createServer((request, response) => {
  const html = PAGES[request.url ?? ""];
  response.writeHead(html ? 200 : 404, { "content-type": "text/html; charset=utf-8" });
  response.end(html ?? "not found");
}).listen(Number(values.port), "127.0.0.1");
