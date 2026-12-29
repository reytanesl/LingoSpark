#!/usr/bin/env node
/**
 * Apply minimal homepage redesign to production index.html.
 *
 * Usage:
 *   node apply-home-redesign.mjs [path/to/index.html] [path/to/output.html]
 *
 * Defaults: reads ../../../tmp/lingospark-index.html or fetches live, writes index.patched.html
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fragmentPath = path.join(__dirname, "home-fragment.html");
const fragment = fs.readFileSync(fragmentPath, "utf8").trim();

const inPath =
  process.argv[2] ||
  (fs.existsSync("/tmp/lingospark-index.html")
    ? "/tmp/lingospark-index.html"
    : null);
const outPath = process.argv[3] || path.join(__dirname, "index.patched.html");

let html;
if (inPath && fs.existsSync(inPath)) {
  html = fs.readFileSync(inPath, "utf8");
} else {
  html = execSync("curl -sL https://www.lingospark.study/", {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
}

const startMarker = '<div class="home-hub-wrap">';
const start = html.indexOf(startMarker);
if (start === -1) {
  console.error("Could not find home-hub-wrap in index.html");
  process.exit(1);
}

/** End at first home-section after screen-home hub (legacy: closes wrap then section-mysets). */
const afterStart = html.slice(start);
const endMatch = afterStart.match(
  /\n\s*<div id="section-mysets" class="home-section">/
);
if (!endMatch || endMatch.index == null) {
  console.error("Could not find section-mysets after home-hub-wrap");
  process.exit(1);
}
const end = start + endMatch.index;

html = html.slice(0, start) + fragment + html.slice(end);

const flatCss = '<link rel="stylesheet" href="site-design-home-flat.css">';
if (!html.includes("site-design-home-flat.css")) {
  html = html.replace(
    '<link rel="stylesheet" href="site-design.css">',
    `<link rel="stylesheet" href="site-design.css">\n    ${flatCss}`
  );
}

const homeJs = '<script src="home-redesign.js"></script>';
if (!html.includes("home-redesign.js")) {
  html = html.replace(
    '<script src="demo-sets.js"></script>',
    `<script src="demo-sets.js"></script>\n    ${homeJs}`
  );
}

/** Polish Live Spark header label if still English-only. */
html = html.replace(
  /<span class="hub-live-quiz-text">Live Spark<\/span>/,
  '<span class="hub-live-quiz-text">Live Spark</span>'
);

fs.writeFileSync(outPath, html);
console.log("Wrote", outPath, "(" + html.length + " bytes)");