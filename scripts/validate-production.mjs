import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";

const publicDir = path.resolve("dist/public");
const htmlPath = path.join(publicDir, "index.html");
const html = await readFile(htmlPath, "utf8");
const errors = [];
const forbiddenFooterCredit = ["afixwebadvert.co.ke", "developers.affix.world", "Affix World Developers"];

if (Buffer.byteLength(html) > 100_000) errors.push("index.html exceeds 100 KB (likely development instrumentation)");
for (const forbidden of ["/__manus__/", "debug-collector", "vite-plugin-manus", "@vite/client"]) {
  if (html.includes(forbidden)) errors.push(`index.html contains forbidden production marker: ${forbidden}`);
}
if (!html.includes('id="root"')) errors.push("index.html has no #root mount point");

const assetRefs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)].map(match => match[1]);
if (!assetRefs.some(ref => ref.endsWith(".js"))) errors.push("index.html references no JavaScript entry asset");
if (!assetRefs.some(ref => ref.endsWith(".css"))) errors.push("index.html references no stylesheet asset");

for (const ref of new Set(assetRefs)) {
  const file = path.join(publicDir, ref.slice(1));
  try {
    await access(file);
    if ((await stat(file)).size === 0) errors.push(`${ref} is empty`);
  } catch {
    errors.push(`${ref} does not exist in dist/public`);
  }
}

const javascriptAssets = [...new Set(assetRefs)].filter(ref => ref.endsWith(".js"));
let builtJavaScript = "";
for (const ref of javascriptAssets) builtJavaScript += await readFile(path.join(publicDir, ref.slice(1)), "utf8");
for (const credit of forbiddenFooterCredit) {
  if (builtJavaScript.includes(credit)) errors.push(`production JavaScript contains removed developer footer credit: ${credit}`);
}

const serverBundle = path.resolve("dist/index.js");
try {
  if ((await stat(serverBundle)).size === 0) errors.push("dist/index.js is empty");
} catch {
  errors.push("dist/index.js is missing");
}

if (errors.length) {
  console.error(`Production artifact validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`Production artifacts valid: ${Buffer.byteLength(html)} byte HTML, ${new Set(assetRefs).size} referenced assets`);
