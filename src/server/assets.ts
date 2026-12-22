// Every file a browser may load, as URL path → file on disk. The Node host and
// the static GitHub Pages build (scripts/pages.mjs) both use this list, so a new
// module, image or track is served just by placing it in the right folder.
// Only these roots and known file types are listed: nothing else on disk,
// including the server's own code and saves, can be requested.
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const mime: Record<string, string> = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
  mp3: "audio/mpeg",
};
// URL prefix → folder. Compiled game rules and client code keep their src/ layout.
const roots: [string, string][] = [
  ["/", "public"],
  ["/game/", "dist/src/game"],
  ["/client/", "dist/src/client"],
];
const fonts: Record<string, string> = {
  "/fonts/title.woff2":
    "node_modules/@fontsource/cinzel/files/cinzel-latin-700-normal.woff2",
  "/fonts/body.woff2":
    "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2",
};

function walk(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  } catch {
    return [];
  }
}
export function siteFiles() {
  const files: Record<string, string> = { ...fonts };
  for (const [url, dir] of roots)
    for (const path of walk(dir))
      if (mime[path.split(".").at(-1)!])
        files[url + relative(dir, path).split(sep).join("/")] = path;
  files["/"] = "public/index.html";
  return files;
}
