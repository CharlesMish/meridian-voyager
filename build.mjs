import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const portable = await build({
  entryPoints: ["exported-replay.tsx"], outfile: "replay.js", write: false, bundle: true,
  minify: true, format: "iife", jsx: "automatic", legalComments: "inline",
  define: { "process.env.NODE_ENV": '"production"', __REPLAY_JS__: '""', __REPLAY_CSS__: '""' },
});
const js = await build({
  entryPoints: ["main.tsx"], bundle: true, outfile: "flight.js", write: false, minify: true,
  format: "iife", jsx: "automatic", alias: { "@": resolve("src") },
  define: { "process.env.NODE_ENV": '"production"', "import.meta.env.DEV": "false",
    __REPLAY_JS__: JSON.stringify(portable.outputFiles.find(f => f.path.endsWith(".js")).text),
    __REPLAY_CSS__: JSON.stringify(portable.outputFiles.find(f => f.path.endsWith(".css")).text) },
  legalComments: "inline"
});
const preflight = "@layer base {" + await readFile("node_modules/tailwindcss/preflight.css","utf8") + "}";
const css = (await readFile("src/styles.css","utf8"))
  .replace('@import "tailwindcss";', () => preflight)
  .replace('@theme {', ':root {');
const extraCSS = js.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? "";
const script = js.outputFiles.find(f => f.path.endsWith(".js")).text.replace(/<\/script/gi, "<\\/script");
const notices = [];
for (const pkg of ["react", "react-dom", "scheduler", "three", "tailwindcss"]) {
  notices.push(pkg + "\n" + await readFile("node_modules/" + pkg + "/LICENSE", "utf8"));
}
await writeFile("THIRD-PARTY.txt", notices.join("\n\n"));
await writeFile("Meridian.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#07091a"><title>Meridian · Kept Flight</title>
<style>${css}
${extraCSS}</style></head><body><div id="root"></div><script type="text/plain" id="third-party-notices">${notices.join("\n\n")}</script><script>${script}</script></body></html>`);
