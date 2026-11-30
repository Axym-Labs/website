#!/usr/bin/env node
// Prerender a built single-page app, so that every page's HTML already carries its text.
//
// Loads each route listed in <dist>/sitemap.xml in headless Chromium, served from <dist> the way GitHub Pages
// serves it (/a/b/ -> a/b/index.html, anything else -> 404.html), and writes the rendered #root into that
// route's index.html. Crawlers, agents and readers without JavaScript then get the full page; with JavaScript
// the browser paints the same page before the scripts run, and React's createRoot replaces it on start.
// Routes listed in PRERENDER_NOSCRIPT (comma-separated paths, e.g. interactive demos whose first paint
// depends on the browser) get the snapshot in a <noscript> block after #root instead, so their look is
// unchanged. 404.html is left alone, so unknown routes never show another page's content.
//
// Usage (after the build, with the `playwright` package and its Chromium installed):
//   PRERENDER_NOSCRIPT=/work/some-demo/ node scripts/prerender.mjs [dist]
// Portable to other Vite/React sites: it needs only a sitemap.xml in the build output and an empty
// <div id="root"></div> in each route's index.html.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const dist = path.resolve(process.argv[2] ?? "dist");
const noscript = new Set((process.env.PRERENDER_NOSCRIPT ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const EMPTY_ROOT = '<div id="root"></div>';
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm",
  ".wasm": "application/wasm", ".pdf": "application/pdf",
};

const routes = [...fs.readFileSync(path.join(dist, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => new URL(m[1]).pathname);
const fileOf = (route) => path.join(dist, route.replace(/^\//, ""), route.endsWith("/") ? "index.html" : "");

// Every route is snapshotted from its untouched file; results are written at the end.
const pristine = new Map(routes.map((route) => [fileOf(route), fs.readFileSync(fileOf(route), "utf8")]));

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  let file = path.join(dist, url);
  if (!file.startsWith(dist)) return res.writeHead(403).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  const found = fs.existsSync(file) && fs.statSync(file).isFile();
  const target = found ? file : path.join(dist, "404.html");
  res.writeHead(found ? 200 : 404, { "content-type": TYPES[path.extname(target)] ?? "application/octet-stream" });
  if (pristine.has(target)) res.end(pristine.get(target));
  else fs.createReadStream(target).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
const out = new Map();
for (const route of routes) {
  await page.goto(origin + route, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const html = await page.evaluate(() => document.getElementById("root")?.innerHTML ?? "");
  const words = await page.evaluate(() => (document.getElementById("root")?.innerText ?? "").split(/\s+/).filter(Boolean).length);
  const source = pristine.get(fileOf(route));
  if (!html || !source.includes(EMPTY_ROOT)) {
    console.log(`skip ${route}: ${html ? "no empty root in its index.html" : "nothing rendered"}`);
    continue;
  }
  const snapshot = noscript.has(route)
    ? `${EMPTY_ROOT}\n    <noscript>${html}</noscript>`
    : `<div id="root">${html}</div>`;
  out.set(fileOf(route), source.replace(EMPTY_ROOT, () => snapshot));
  console.log(`${noscript.has(route) ? "noscript" : "prerendered"} ${route} (${words} words)`);
}
await browser.close();
server.close();
for (const [file, html] of out) fs.writeFileSync(file, html);
if (errors.length) console.log(`page errors during prerendering:\n  ${errors.join("\n  ")}`);
console.log(`prerendered ${out.size} of ${routes.length} routes`);
