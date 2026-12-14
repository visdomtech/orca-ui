import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { lint } from "@google/design.md/linter";
import { describe, expect, it } from "vitest";

import { contrastRatio, themeColorVars } from "./css";
import { DEFAULT_THEME } from "./default";
import { designMdFrontMatter, replaceFrontMatter } from "./designMd";
import { componentTokens, type ComponentToken } from "./designTokens";
import { isHexColor, type OrcaTheme } from "./model";
import { checkThemeReadability } from "./readability";

const designMdPath = fileURLToPath(new URL("../../DESIGN.md", import.meta.url));
const designMd = readFileSync(designMdPath, "utf8");

function themed(change: (theme: OrcaTheme) => void): OrcaTheme {
  const theme = structuredClone(DEFAULT_THEME);
  change(theme);
  return theme;
}

/** The warnings of a theme both of whose modes were checked. */
function warningsOf(theme: OrcaTheme) {
  const result = checkThemeReadability(theme);
  expect(result.unchecked).toEqual([]);
  return result.warnings;
}

describe("checkThemeReadability", () => {
  it("finds nothing wrong with the built-in theme", () => {
    expect(checkThemeReadability(DEFAULT_THEME)).toEqual({ warnings: [], unchecked: [] });
  });

  it("warns when the soft button's brand text sits on a pale brand tint", () => {
    const warnings = warningsOf(themed((t) => void (t.palettes.light.brand = "#FFFF66")));
    const soft = warnings.find((w) => w.usedBy.includes("button-soft"));
    expect(soft).toMatchObject({ mode: "light", foreground: "brand", background: "brand-soft", minimum: 4.5 });
    expect(soft!.ratio).toBeLessThan(4.5);
    expect(soft!.ratio).toBe(Math.round(soft!.ratio * 100) / 100);
    expect(soft!.ratio).toBe(Math.floor(contrastRatio(soft!.foregroundHex, soft!.backgroundHex) * 100) / 100);
    expect(warnings.every((w) => w.mode === "light")).toBe(true);
  });

  it("warns about a primary button whose label cannot reach 4.5:1 on the brand", () => {
    const warnings = warningsOf(themed((t) => void (t.palettes.light.brand = "#BB5566")));
    const primary = warnings.find((w) => w.foreground === "brand-contrast" && w.background === "brand");
    expect(primary?.usedBy).toEqual(expect.arrayContaining(["button-primary", "subapp-header"]));
  });

  it("warns about grey muted text, naming the base pair", () => {
    const warnings = warningsOf(themed((t) => void (t.palettes.light.textMuted = "#AAAAAA")));
    const muted = warnings.find((w) => w.foreground === "text-muted" && w.background === "surface");
    expect(muted).toMatchObject({ mode: "light", foregroundHex: "#AAAAAA", backgroundHex: "#FFFFFF" });
    expect(muted!.usedBy).toContain("muted text");
    expect(muted!.usedBy).toContain("card-secondary-text");
    // No component draws muted text on the canvas, so only the base pair finds it.
    const onCanvas = warnings.find((w) => w.foreground === "text-muted" && w.background === "canvas");
    expect(onCanvas).toMatchObject({ mode: "light", foregroundHex: "#AAAAAA", usedBy: ["muted text"] });
  });

  it("merges one pair used by several components into a single warning", () => {
    const warnings = warningsOf(themed((t) => void (t.palettes.light.textMuted = "#AAAAAA")));
    const keys = warnings.map((w) => `${w.mode} ${w.foreground} ${w.background}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("rounds the ratio down, so a pair just under 4.5:1 never reads as 4.5", () => {
    // #0878D6 on white is 4.4988:1.
    const warnings = warningsOf(themed((t) => void (t.palettes.light.textMuted = "#0878D6")));
    const muted = warnings.find((w) => w.foreground === "text-muted" && w.background === "surface");
    expect(muted).toMatchObject({ foregroundHex: "#0878D6", backgroundHex: "#FFFFFF", ratio: 4.49, minimum: 4.5 });
    expect(warnings.every((w) => w.ratio < w.minimum)).toBe(true);
  });

  it("keeps each mode's components apart when both modes fail the same pair", () => {
    const warnings = warningsOf(themed((t) => {
      t.palettes.light.textMuted = "#AAAAAA";
      t.palettes.dark.textMuted = "#555555";
    }));
    const components = (mode: string) => warnings
      .filter((w) => w.mode === mode)
      .flatMap((w) => w.usedBy)
      .filter((name) => !name.includes(" "));
    expect(components("light")).toContain("card-secondary-text");
    expect(components("dark")).toContain("card-secondary-text-dark");
    expect(components("light").every((name) => !name.endsWith("-dark"))).toBe(true);
    expect(components("dark").every((name) => name.includes("-dark"))).toBe(true);
  });

  it("is deterministic", () => {
    const theme = themed((t) => void (t.palettes.light.textMuted = "#AAAAAA"));
    expect(checkThemeReadability(theme)).toEqual(checkThemeReadability(structuredClone(theme)));
  });

  it("lists a mode with an invalid colour as unchecked and still checks the other", () => {
    const theme = themed((t) => {
      t.palettes.light.brand = "#12";
      t.palettes.dark.textMuted = "#555555";
    });
    const { warnings, unchecked } = checkThemeReadability(theme);
    expect(unchecked).toEqual(["light"]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings.every((w) => w.mode === "dark")).toBe(true);
  });

  it("checks a draft whose typography, radius and density are not filled in yet", () => {
    // The admin form may hold only the palettes while an admin edits them.
    const { palettes } = themed((t) => void (t.palettes.light.textMuted = "#AAAAAA"));
    const { warnings, unchecked } = checkThemeReadability({ palettes });
    expect(unchecked).toEqual([]);
    expect(warnings.some((w) => w.foreground === "text-muted")).toBe(true);
  });

  it("checks a draft with one mode filled in, listing the other as unchecked", () => {
    const { dark } = themed((t) => void (t.palettes.dark.textMuted = "#555555")).palettes;
    const { warnings, unchecked } = checkThemeReadability({ palettes: { dark } });
    expect(unchecked).toEqual(["light"]);
    expect(warnings.some((w) => w.mode === "dark" && w.foreground === "text-muted")).toBe(true);
  });

  it("treats a field cleared to null as not filled in", () => {
    const { light, dark } = DEFAULT_THEME.palettes;
    const result = checkThemeReadability({ palettes: { light: { ...light, brand: null }, dark: { ...dark, text: undefined } } });
    expect(result).toEqual({ warnings: [], unchecked: ["light", "dark"] });
  });

  it.each([undefined, null, {}, { palettes: null }])("lists both modes as unchecked for %j", (draft) => {
    expect(checkThemeReadability(draft)).toEqual({ warnings: [], unchecked: ["light", "dark"] });
  });

  it("skips a component whose colour role the theme does not define, instead of throwing", () => {
    // Simulates a typo in designTokens.ts; the test below catches the typo itself.
    const list = componentTokens() as ComponentToken[];
    list.push({ name: "typo", mode: "light", props: [
      { key: "backgroundColor", value: { color: "surface" } },
      { key: "textColor", value: { color: "text-mute" } },
    ] });
    try {
      // The check reads the same cached list, so the entry above reaches it.
      expect(componentTokens().at(-1)?.name).toBe("typo");
      expect(checkThemeReadability(DEFAULT_THEME)).toEqual({ warnings: [], unchecked: [] });
    } finally {
      list.pop();
    }
  });

  it("skips a component whose colour role is not a hex colour, instead of reporting NaN", () => {
    // focus-ring is an rgba() value, which has no WCAG ratio here.
    const list = componentTokens() as ComponentToken[];
    list.push({ name: "rgba", mode: "light", props: [
      { key: "backgroundColor", value: { color: "surface" } },
      { key: "textColor", value: { color: "focus-ring" } },
    ] });
    try {
      expect(componentTokens().at(-1)?.name).toBe("rgba");
      expect(checkThemeReadability(DEFAULT_THEME)).toEqual({ warnings: [], unchecked: [] });
    } finally {
      list.pop();
    }
  });

  it("uses only colour roles the theme defines in every component", () => {
    for (const component of componentTokens()) {
      const vars = themeColorVars(DEFAULT_THEME.palettes[component.mode], component.mode) as Record<string, string>;
      for (const { key, value } of component.props) {
        if (!("color" in value)) continue;
        const hex = vars[`--orca-color-${value.color}`];
        expect(isHexColor(hex), `${component.name} ${key} uses "${value.color}", which is ${hex ?? "not a theme colour"}, not #RRGGBB`)
          .toBe(true);
      }
    }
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
    const ours = warningsOf(theme)
      .flatMap((w) => w.usedBy)
      .filter((name) => known.has(name))
      .sort();
    expect(linted.length).toBeGreaterThan(0);
    expect(ours).toEqual(linted);
  });
});

describe("bundle size", () => {
  it("leaves the component table out of a bundle that does not call checkThemeReadability", async () => {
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
