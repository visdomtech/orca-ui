/**
 * Rewrites DESIGN.md's front matter from the theme code. Run it after changing
 * src/theme or src/theme/designTokens.ts: `bun run design:generate`.
 */

import { readFileSync, writeFileSync } from "node:fs";

import { DEFAULT_THEME } from "../src/theme/default";
import { designMdFrontMatter, replaceFrontMatter } from "../src/theme/designMd";

const path = new URL("../DESIGN.md", import.meta.url);
const current = readFileSync(path, "utf8");
const next = replaceFrontMatter(current, designMdFrontMatter(DEFAULT_THEME));

if (next === current) {
  console.log("DESIGN.md is up to date");
} else {
  writeFileSync(path, next);
  console.log("DESIGN.md tokens regenerated");
}
