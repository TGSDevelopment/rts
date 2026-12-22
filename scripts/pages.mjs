// Assembles the static GitHub Pages build in site/. Run `npm run pages`.
// The page is flagged offline so the client runs the engine in the browser.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const out = "site";
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of readdirSync("public"))
  if (f !== "index.html") cpSync("public/" + f, out + "/" + f, { recursive: true });
for (const f of readdirSync("dist/src"))
  if (f.endsWith(".js") && f !== "server.js") cpSync("dist/src/" + f, out + "/" + f);
cpSync("node_modules/@fontsource/cinzel/files/cinzel-latin-700-normal.woff2", out + "/title.woff2");
cpSync("node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2", out + "/body.woff2");
const html = readFileSync("public/index.html", "utf8");
if (!html.includes('<html lang="en">')) throw Error("index.html lost its <html> tag.");
writeFileSync(out + "/index.html", html.replace('<html lang="en">', '<html lang="en" data-offline>'));
writeFileSync(out + "/.nojekyll", "");
console.log("Static site written to " + out + "/");
