/**
 * Bundles the inline theme bootstrap into one minified IIFE at
 * dist/theme-bootstrap.js. The host's Vite config inlines that file into
 * index.html, so the browser applies the theme before first paint.
 */

import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

await build({
  entryPoints: [root + "src/theme/bootstrap.ts"],
  outfile: root + "dist/theme-bootstrap.js",
  bundle: true,
  format: "iife",
  minify: true,
  target: ["es2020"],
  legalComments: "none",
  logLevel: "warning",
});
