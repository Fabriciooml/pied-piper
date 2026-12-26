// Fails when a component stylesheet or component file hardcodes a color or font.
// Look values belong in src/theme/ only (see docs/engineering-principles.md, "Theming").
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../src", import.meta.url).pathname;
const SKIP = join(SRC, "theme");
const RULES = [
  [/#[0-9a-fA-F]{3,8}\b/, "hex color"],
  [/\brgba?\(/, "rgb() color"],
  [/\bhsla?\(/, "hsl() color"],
  [/font-family\s*:/, "font-family (use var(--font-body))"],
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (path === SKIP) continue;
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(css|tsx)$/.test(name)) yield path;
  }
}

let problems = 0;
for (const file of files(SRC)) {
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    for (const [pattern, label] of RULES) {
      if (pattern.test(line)) {
        console.error(`${file.replace(SRC, "src")}:${i + 1}: ${label}`);
        problems++;
      }
    }
  });
}
if (problems) {
  console.error(`\n${problems} hardcoded look value(s). Move them into src/theme/.`);
  process.exit(1);
}
console.log("theme check ok");
