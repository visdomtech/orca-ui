import { defineConfig } from "tsup";

export default defineConfig({
  entry: { federation: "src/federation/index.ts" },
  format: ["esm", "cjs"],
  platform: "node",
  dts: true,
  treeshake: true,
  sourcemap: true,
  clean: false,
  outExtension({ format }) {
    return { js: format === "cjs" ? ".cjs" : ".mjs" };
  },
});
