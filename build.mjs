import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const production = '"production"';
const shared = {
  bundle: true, minify: true, format: "iife", jsx: "automatic",
  legalComments: "inline", logLevel: "warning",
};
const replay = await build({
  ...shared, loader: { ".webp": "dataurl" }, entryPoints: ["exported-replay.tsx"], outfile: "replay.js", write: false,
  define: { "process.env.NODE_ENV": production, __REPLAY_JS__: '""', __REPLAY_CSS__: '""' },
});
function output(result, suffix) {
  return result.outputFiles.find(file => file.path.endsWith(suffix))?.text ?? "";
}
const notices = ["Meridian Voyager\n" + await readFile("LICENSE", "utf8")];
for (const pkg of ["react", "react-dom", "scheduler", "three", "tailwindcss", "webm-muxer"]) {
  notices.push(pkg + "\n" + await readFile("node_modules/" + pkg + "/LICENSE", "utf8"));
}
const licenses = notices.join("\n\n");
const options = {
  ...shared, entryPoints: ["main.tsx"], alias: { "@": resolve("src") },
  define: {
    "process.env.NODE_ENV": production,
    "import.meta.env.DEV": "false",
    __REPLAY_JS__: JSON.stringify(output(replay, ".js")),
    __REPLAY_CSS__: JSON.stringify(output(replay, ".css") + "\n/*\n" + licenses.replaceAll("*/", "* /") + "\n*/"),
  },
};
await mkdir("dist/assets", { recursive: true });
const offline = await build({
  ...options, outfile: "voyager.js", write: false, loader: { ".webp": "dataurl", ".wav": "binary" },
});
await build({
  ...options, outfile: "dist/assets/voyager.js", loader: { ".webp": "file", ".wav": "binary" },
  assetNames: "[name]-[hash]", publicPath: "./assets",
});

const preflight = "@layer base {" + await readFile("node_modules/tailwindcss/preflight.css", "utf8") + "}";
const styles = (await readFile("src/styles.css", "utf8"))
  .replace('@import "tailwindcss";', () => preflight)
  .replace("@theme {", ":root {");
await writeFile("dist/assets/stage.css", styles);
await writeFile("dist/THIRD-PARTY.txt", licenses);
const head = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#07091a"><title>Meridian Voyager · Supper Run</title>`;
await writeFile("dist/index.html", head + `
<link href="./assets/stage.css" rel="stylesheet"><link href="./assets/voyager.css" rel="stylesheet">
</head><body><div id="root"></div><script defer src="./assets/voyager.js"></script></body></html>`);
const script = output(offline, ".js").replace(/<\/script/gi, "<\\/script");
await writeFile("Meridian.html", head + `
<style>${styles}\n${output(offline, ".css")}</style></head>
<body><div id="root"></div><script type="text/plain" id="third-party-notices">${licenses}</script>
<script>${script}</script></body></html>`);
