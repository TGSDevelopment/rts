// Assembles the static GitHub Pages build in site/. Run `npm run pages`.
// It copies exactly what the Node host serves (src/server/assets.ts), and flags
// the page offline so the client runs the engine in the browser.
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { siteFiles } from "../dist/src/server/assets.js";

const out = "site";
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const [url, path] of Object.entries(siteFiles())) {
  if (url === "/" || url === "/index.html") continue;
  mkdirSync(dirname(out + url), { recursive: true });
  cpSync(path, out + url);
}
const html = readFileSync("public/index.html", "utf8");
if (!html.includes('<html lang="en">'))
  throw Error("index.html lost its <html> tag.");
writeFileSync(
  out + "/index.html",
  html.replace('<html lang="en">', '<html lang="en" data-offline>'),
);
writeFileSync(out + "/.nojekyll", "");
console.log("Static site written to " + out + "/");
