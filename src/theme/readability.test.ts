import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { lint } from "@google/design.md/linter";
import { describe, expect, it } from "vitest";

import { contrastRatio } from "./css";
import { DEFAULT_THEME } from "./default";
import { designMdFrontMatter, replaceFrontMatter } from "./designMd";
import { componentTokens } from "./designTokens";
import type { OrcaTheme } from "./model";
import { themeReadabilityWarnings } from "./readability";

const designMdPath = fileURLToPath(new URL("../../DESIGN.md", import.meta.url));
const designMd = readFileSync(designMdPath, "utf8");

function themed(change: (theme: OrcaTheme) => void): OrcaTheme {
  const theme = structuredClone(DEFAULT_THEME);
  change(theme);
  return theme;
}

describe("themeReadabilityWarnings", () => {
  it("finds nothing wrong with the built-in theme", () => {
    expect(themeReadabilityWarnings(DEFAULT_THEME)).toEqual([]);
  });

  it("warns when the soft button's brand text sits on a pale brand tint", () => {
    const warnings = themeReadabilityWarnings(themed((t) => void (t.palettes.light.brand = "#FFFF66")));
    const soft = warnings.find((w) => w.usedBy.includes("button-soft"));
    expect(soft).toMatchObject({ mode: "light", foreground: "brand", background: "brand-soft", minimum: 4.5 });
    expect(soft!.ratio).toBeLessThan(4.5);
    expect(soft!.ratio).toBe(Math.round(soft!.ratio * 100) / 100);
    expect(soft!.ratio).toBe(Math.round(contrastRatio(soft!.foregroundHex, soft!.backgroundHex) * 100) / 100);
    expect(warnings.every((w) => w.mode === "light")).toBe(true);
  });

  it("warns about a primary button whose label cannot reach 4.5:1 on the brand", () => {
    const warnings = themeReadabilityWarnings(themed((t) => void (t.palettes.light.brand = "#BB5566")));
    const primary = warnings.find((w) => w.foreground === "brand-contrast" && w.background === "brand");
    expect(primary?.usedBy).toEqual(expect.arrayContaining(["button-primary", "subapp-header"]));
  });

  it("warns about grey muted text, naming the base pair", () => {
    const warnings = themeReadabilityWarnings(themed((t) => void (t.palettes.light.textMuted = "#AAAAAA")));
    const muted = warnings.find((w) => w.foreground === "text-muted" && w.background === "surface");
    expect(muted).toMatchObject({ mode: "light", foregroundHex: "#AAAAAA", backgroundHex: "#FFFFFF" });
    expect(muted!.usedBy).toContain("muted text");
    expect(muted!.usedBy).toContain("card-secondary-text");
    // No component draws muted text on the canvas, so only the base pair finds it.
    const onCanvas = warnings.find((w) => w.foreground === "text-muted" && w.background === "canvas");
    expect(onCanvas).toMatchObject({ mode: "light", foregroundHex: "#AAAAAA", usedBy: ["muted text"] });
  });

  it("merges one pair used by several components into a single warning", () => {
    const warnings = themeReadabilityWarnings(themed((t) => void (t.palettes.light.textMuted = "#AAAAAA")));
    const keys = warnings.map((w) => `${w.mode} ${w.foreground} ${w.background}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("is deterministic", () => {
    const theme = themed((t) => void (t.palettes.light.textMuted = "#AAAAAA"));
    expect(themeReadabilityWarnings(theme)).toEqual(themeReadabilityWarnings(structuredClone(theme)));
  });

  it("skips a mode with an invalid colour and still checks the other", () => {
    const theme = themed((t) => {
      t.palettes.light.brand = "red";
      t.palettes.dark.textMuted = "#555555";
    });
    let warnings: ReturnType<typeof themeReadabilityWarnings> = [];
    expect(() => (warnings = themeReadabilityWarnings(theme))).not.toThrow();
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings.every((w) => w.mode === "dark")).toBe(true);
  });

  it("checks a draft whose typography, radius and density are not filled in yet", () => {
    // The admin form may hold only the palettes while an admin edits them.
    const draft = { palettes: themed((t) => void (t.palettes.light.textMuted = "#AAAAAA")).palettes } as OrcaTheme;
    let warnings: ReturnType<typeof themeReadabilityWarnings> = [];
    expect(() => (warnings = themeReadabilityWarnings(draft))).not.toThrow();
    expect(warnings.some((w) => w.foreground === "text-muted")).toBe(true);
  });

  it("does not throw on a theme with no palettes", () => {
    expect(themeReadabilityWarnings({} as OrcaTheme)).toEqual([]);
  });

  // The linter's contrast-ratio rule reads the generated front matter, so it is
  // an independent check of which components this function names.
  it.each<[string, (theme: OrcaTheme) => void]>([
    ["pale brand and grey muted text", (t) => {
      t.palettes.light.brand = "#FFFF66";
      t.palettes.light.textMuted = "#AAAAAA";
    }],
    ["mid-tone brand and danger in both modes", (t) => {
      t.palettes.light.brand = "#BB5566";
      t.palettes.dark.brand = "#BB5566";
      t.palettes.light.danger = "#CC6600";
      t.palettes.dark.danger = "#BB5566";
    }],
    ["low-contrast text and surfaces", (t) => {
      t.palettes.light.text = "#999999";
      t.palettes.dark.text = "#555555";
      t.palettes.dark.textMuted = "#444444";
    }],
  ])("names the same components as the design.md linter for %s", (_name, change) => {
    const theme = themed(change);
    const doc = replaceFrontMatter(designMd, designMdFrontMatter(theme));
    const linted = lint(doc, { filePath: designMdPath })
      .findings.filter((f) => f.rule === "contrast-ratio")
      .map((f) => f.path!.replace(/^components\./, ""))
      .sort();
    const known = new Set(componentTokens().map((c) => c.name));
    const ours = themeReadabilityWarnings(theme)
      .flatMap((w) => w.usedBy)
      .filter((name) => known.has(name))
      .sort();
    expect(linted.length).toBeGreaterThan(0);
    expect(ours).toEqual(linted);
  });
});

describe("bundle size", () => {
  it("leaves the component table out of a bundle that does not call themeReadabilityWarnings", async () => {
    const { build } = await import("esbuild");
    const result = await build({
      stdin: { contents: 'export { contrastOn } from "./src/theme/index.ts";', resolveDir: process.cwd(), loader: "ts" },
      bundle: true,
      write: false,
      format: "esm",
      packages: "external",
      // Like a consumer bundling dist/index.js, where every module is one file
      // and the package's sideEffects flag cannot drop whole modules.
      ignoreAnnotations: true,
      logLevel: "silent",
    });
    const code = result.outputFiles[0].text;
    expect(code).toContain("contrastOn");
    expect(code).not.toContain("chip-warning-solid-dark");
  });
});
