// Lists the lint findings grandfathered in eslint-suppressions.json, worst
// files first, so refactoring can start where it pays most. `npm run debt`
import { readFileSync } from "node:fs";

const suppressions = JSON.parse(
  readFileSync("eslint-suppressions.json", "utf8"),
);
const files = Object.entries(suppressions)
  .map(([file, rules]) => {
    const counts = Object.entries(rules).map(([rule, { count }]) => [
      rule,
      count,
    ]);
    return { file, total: counts.reduce((n, [, c]) => n + c, 0), counts };
  })
  .sort((a, b) => b.total - a.total);
let total = 0;
for (const { file, total: n, counts } of files) {
  total += n;
  const detail = counts
    .sort((a, b) => b[1] - a[1])
    .map(([rule, c]) => `${rule.replace("@typescript-eslint/", "")} ${c}`)
    .join(", ");
  console.log(`${String(n).padStart(4)}  ${file}  (${detail})`);
}
console.log(`${String(total).padStart(4)}  total in ${files.length} files`);
