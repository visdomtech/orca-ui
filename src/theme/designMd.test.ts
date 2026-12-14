import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { lint, type ResolvedDimension } from "@google/design.md/linter";
import { describe, expect, it } from "vitest";

import { themeCssVars } from "./css";
import { DEFAULT_THEME } from "./default";
import { designMdFrontMatter, replaceFrontMatter } from "./designMd";
import { PROSE_ONLY, RADIUS, SPACING, TYPE_SCALE } from "./designTokens";
import type { ColorMode, OrcaTheme } from "./model";

const designMdPath = fileURLToPath(new URL("../../DESIGN.md", import.meta.url));
const designMd = readFileSync(designMdPath, "utf8");

function themed(change: (theme: OrcaTheme) => void): OrcaTheme {
  const theme = structuredClone(DEFAULT_THEME);
  change(theme);
  return theme;
}

describe("designMdFrontMatter", () => {
  it("starts with the generated-file notice", () => {
    expect(designMdFrontMatter(DEFAULT_THEME).split("\n")[0]).toBe(
      "# Generated in the orca-ui repository from src/theme by bun run design:generate. In an app, don't edit this file: the published theme sets the live values.",
    );
  });

  it("is deterministic and uses LF only", () => {
    const first = designMdFrontMatter(DEFAULT_THEME);
    expect(designMdFrontMatter(structuredClone(DEFAULT_THEME))).toBe(first);
    expect(first).not.toContain("\r");
  });

  it.each([
    ["true", '"true"'],
    ["123", '"123"'],
    ["No", '"No"'],
    ["IBM Plex Sans", "IBM Plex Sans"],
  ])("writes the font %s as %s", (font, written) => {
    const theme = themed((t) => {
      t.typography.fontFamily = `${font}, sans-serif`;
    });
    expect(designMdFrontMatter(theme)).toContain(`fontFamily: ${written}\n`);
  });

  it("strips quotes from the first family of the stack", () => {
    const theme = themed((t) => {
      t.typography.fontFamily = `'Open Sans', sans-serif`;
    });
    expect(designMdFrontMatter(theme)).toContain("fontFamily: Open Sans\n");
  });

  it("keeps an apostrophe inside a family name", () => {
    const theme = themed((t) => {
      t.typography.fontFamily = `"Ma'ruf Sans", sans-serif`;
    });
    expect(designMdFrontMatter(theme)).toContain(`fontFamily: "Ma'ruf Sans"\n`);
  });

  it("keeps a comma inside a quoted family name", () => {
    const theme = themed((t) => {
      t.typography.fontFamily = `"Foo, Bar", serif`;
    });
    expect(designMdFrontMatter(theme)).toContain(`fontFamily: "Foo, Bar"\n`);
  });

  it.each<[string, (theme: OrcaTheme) => void, RegExp]>([
    ["a base size that is not a number", (t) => void (t.typography.baseSizePx = "14px\nevil: 1" as unknown as number), /got "14px\\nevil: 1"/],
    ["a radius that is NaN", (t) => void (t.radiusPx = Number.NaN), /radiusPx .* got NaN/],
    ["an infinite base size", (t) => void (t.typography.baseSizePx = Number.POSITIVE_INFINITY), /got Infinity/],
    ["a negative radius", (t) => void (t.radiusPx = -5), /radiusPx must be a number from 0 to 32, got -5/],
    ["a base size parseTheme would reject", (t) => void (t.typography.baseSizePx = 30), /baseSizePx must be a number from 12 to 20, got 30/],
  ])("refuses %s instead of writing it into the YAML", (_name, change, message) => {
    expect(() => designMdFrontMatter(themed(change))).toThrow(message);
  });
});

describe.each<[string, (theme: OrcaTheme) => void]>([
  ["radius 0", (t) => void (t.radiusPx = 0)],
  ["base size 16", (t) => void (t.typography.baseSizePx = 16)],
  ["another font", (t) => void (t.typography.fontFamily = `"IBM Plex Sans", sans-serif`)],
  ["lowercase hex", (t) => void (t.palettes.light.brand = "#ff6600")],
  [
    "dark brand in light mode",
    (t) => {
      t.palettes.light.brand = "#1A1F44";
      t.palettes.dark.brand = "#F2E96B";
    },
  ],
])("a generated document for %s", (_name, change) => {
  const theme = themed(change);
  const doc = replaceFrontMatter(designMd, designMdFrontMatter(theme));
  const report = lint(doc, { filePath: designMdPath });
  const ds = report.designSystem;
  const px = (d: ResolvedDimension | undefined) => (d ? `${d.value}${d.unit}` : undefined);

  it("lints without errors", () => {
    const bad = report.findings.filter(
      (f) => f.severity === "error" || (f.severity === "warning" && f.rule !== "contrast-ratio"),
    );
    expect(bad).toEqual([]);
  });

  it.each<ColorMode>(["light", "dark"])("carries the %s colours themeCssVars writes", (mode) => {
    const expected: Record<string, string> = {};
    for (const [name, value] of Object.entries(themeCssVars(theme, mode))) {
      if (name.startsWith("--orca-color-") && !PROSE_ONLY.has(name)) {
        expected[`${mode}.${name.slice("--orca-color-".length)}`] = value.toLowerCase();
      }
    }
    const actual: Record<string, string> = {};
    for (const [name, token] of ds.colors) {
      if (name.startsWith(`${mode}.`)) actual[name] = (token as { hex: string }).hex.toLowerCase();
    }
    expect(actual).toEqual(expected);
  });

  it("carries the radii and both density scales", () => {
    const vars: Record<string, string> = themeCssVars(theme, "light");
    for (const [variable, name] of Object.entries(RADIUS)) {
      expect(px(ds.rounded.get(name)), `rounded.${name}`).toBe(vars[variable]);
    }
    // The expected values come from the variables themselves, not from SPACING.
    for (const [density, prefix] of [["comfortable", ""], ["compact", "compact."]] as const) {
      const densityVars: Record<string, string> = themeCssVars({ ...theme, density }, "light");
      for (const name of Object.values(SPACING)) {
        expect(px(ds.spacing.get(`${prefix}${name}`)), `${prefix}${name}`).toBe(densityVars[`--orca-${name}`]);
      }
    }
  });

  it("sizes body text from the theme's base size and uses its font families", () => {
    const first = (stack: string) => stack.split(",")[0].trim().replace(/^(["'])(.*)\1$/, "$2");
    for (const style of TYPE_SCALE) {
      const token = ds.typography.get(style.name);
      if (style.size === "base") expect(px(token?.fontSize), style.name).toBe(`${theme.typography.baseSizePx}px`);
      const family = style.mono ? theme.typography.monoFontFamily : theme.typography.fontFamily;
      expect(token?.fontFamily, style.name).toBe(first(family));
    }
  });
});

describe("replaceFrontMatter", () => {
  it("replaces only the front matter and keeps the body", () => {
    expect(replaceFrontMatter("---\nold: 1\n---\n\n# Body\n", "new: 2\n")).toBe("---\nnew: 2\n---\n\n# Body\n");
  });

  it("keeps CRLF line endings", () => {
    expect(replaceFrontMatter("---\r\nold: 1\r\n---\r\n\r\n# Body\r\n", "a: 1\nb: 2\n")).toBe(
      "---\r\na: 1\r\nb: 2\r\n---\r\n\r\n# Body\r\n",
    );
  });

  it("takes the line ending from the opening fence, not from the body", () => {
    expect(replaceFrontMatter("---\nold: 1\n---\n\n# Body\r\n", "a: 1\nb: 2\n")).toBe(
      "---\na: 1\nb: 2\n---\n\n# Body\r\n",
    );
  });

  it("keeps a leading byte-order mark", () => {
    expect(replaceFrontMatter("\uFEFF---\nold: 1\n---\n# Body\n", "a: 1\n")).toBe("\uFEFF---\na: 1\n---\n# Body\n");
  });

  it("accepts fence lines with trailing spaces", () => {
    expect(replaceFrontMatter("--- \nold: 1\n---  \n# Body\n---\n", "a: 1\n")).toBe(
      "--- \na: 1\n---  \n# Body\n---\n",
    );
  });

  it("throws a clear error without the fences", () => {
    expect(() => replaceFrontMatter("# Body\n", "a: 1\n")).toThrow(/front matter/);
    expect(() => replaceFrontMatter("---\na: 1\n", "a: 1\n")).toThrow(/front matter/);
  });
});
