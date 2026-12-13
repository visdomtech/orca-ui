import { readFileSync } from "node:fs";

import { lint } from "@google/design.md/linter";
import { describe, expect, it } from "vitest";

import { DENSITY_SCALE, themeCssVars } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode, Density } from "./theme/model";

/**
 * DESIGN.md (repo root, shipped in the package) describes the theme to coding
 * agents. Its token values must be the built-in theme's, so this test fails
 * whenever the theme code and the document drift apart.
 */
const report = lint(readFileSync(new URL("../DESIGN.md", import.meta.url), "utf8"));
const ds = report.designSystem;

type Dimension = { value: number; unit: string };
const px = (token: unknown) => {
  const d = token as Dimension | undefined;
  return d ? `${d.value}${d.unit}` : undefined;
};

/** DESIGN.md spacing names for the DENSITY_SCALE fields; they match the --orca-* variables. */
const SPACING_NAMES: Record<keyof (typeof DENSITY_SCALE)[Density], string> = {
  space1: "space-1",
  space2: "space-2",
  space3: "space-3",
  space4: "space-4",
  controlHeight: "control-height",
  controlHeightSM: "control-height-sm",
  controlHeightLG: "control-height-lg",
  rowHeight: "row-height",
  cardPadding: "card-padding",
  formGap: "form-gap",
  toolbarGap: "toolbar-gap",
  containerPadding: "container-padding",
  overlayPadding: "overlay-padding",
};

describe("DESIGN.md", () => {
  it("lints without errors or warnings", () => {
    expect(report.findings.filter((f) => f.severity !== "info")).toEqual([]);
  });

  it.each<ColorMode>(["light", "dark"])("lists every %s colour the theme writes, with the same value", (mode) => {
    const expected: Record<string, string> = {};
    for (const [name, value] of Object.entries(themeCssVars(DEFAULT_THEME, mode))) {
      // Only hex colours are tokens; focus-ring and shadows are rgba and stay prose.
      if (name.startsWith("--orca-color-") && value.startsWith("#")) {
        expected[`${mode}.${name.slice("--orca-color-".length)}`] = value.toLowerCase();
      }
    }
    const actual: Record<string, string> = {};
    for (const [name, token] of ds.colors) {
      if (name.startsWith(`${mode}.`)) actual[name] = (token as { hex: string }).hex.toLowerCase();
    }
    expect(actual).toEqual(expected);
  });

  it("uses the theme's font families and base size", () => {
    const family = (stack: string) => stack.split(",")[0].replace(/["']/g, "").trim();
    const body = ds.typography.get("body-md") as { fontFamily: string; fontSize: unknown };
    expect(body.fontFamily).toBe(family(DEFAULT_THEME.typography.fontFamily));
    expect(px(body.fontSize)).toBe(`${DEFAULT_THEME.typography.baseSizePx}px`);
    const mono = ds.typography.get("mono-sm") as { fontFamily: string };
    expect(mono.fontFamily).toBe(family(DEFAULT_THEME.typography.monoFontFamily));
  });

  it("derives the radii from the theme's radius like --orca-radius-*", () => {
    const vars = themeCssVars(DEFAULT_THEME, "light");
    expect(px(ds.rounded.get("sm"))).toBe(vars["--orca-radius-sm"]);
    expect(px(ds.rounded.get("md"))).toBe(vars["--orca-radius"]);
    expect(px(ds.rounded.get("lg"))).toBe(vars["--orca-radius-lg"]);
  });

  it.each<[Density, string]>([
    ["comfortable", ""],
    ["compact", "compact."],
  ])("matches the %s density scale", (density, prefix) => {
    for (const [field, name] of Object.entries(SPACING_NAMES)) {
      const value = DENSITY_SCALE[density][field as keyof typeof SPACING_NAMES];
      expect(px(ds.spacing.get(`${prefix}${name}`)), `${prefix}${name}`).toBe(`${value}px`);
    }
  });
});
