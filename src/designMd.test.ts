import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { lint, type ResolvedDimension } from "@google/design.md/linter";
import { describe, expect, it } from "vitest";

import { orcaAntdTheme } from "./antdTheme";
import { MODAL_WIDTHS } from "./modalWidths";
import { themeCssVars } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode, Density } from "./theme/model";

/**
 * DESIGN.md (repo root, shipped in the package) describes the theme to coding
 * agents. Its token values must be the built-in theme's, so this test fails
 * whenever the theme code and the document drift apart. Values with no single
 * source in code (the type scale, motion, most component tokens) are kept by
 * hand; see the README.
 */
const designMdPath = fileURLToPath(new URL("../DESIGN.md", import.meta.url));
// filePath lets the linter resolve the document's `@docs/...` references.
const report = lint(readFileSync(designMdPath, "utf8"), { filePath: designMdPath });
const ds = report.designSystem;

const px = (d: ResolvedDimension | undefined) => (d ? `${d.value}${d.unit}` : undefined);
const hex = (value: unknown) => (value as { hex?: string } | undefined)?.hex?.toLowerCase();

/** rgba variables DESIGN.md names in prose instead of listing as tokens. */
const PROSE_ONLY = new Set(["--orca-color-focus-ring", "--orca-shadow-overlay"]);
const isSpacingVar = (name: string) =>
  !PROSE_ONLY.has(name) && !/^--orca-(color|font|radius)(-|$)/.test(name);

describe("DESIGN.md", () => {
  it("lints without errors or warnings, including its file references", () => {
    // token-summary is the one finding every document gets; any other info
    // (an empty or omitted group) is worth knowing about too.
    expect(report.findings.filter((f) => f.rule !== "token-summary")).toEqual([]);
  });

  it.each<ColorMode>(["light", "dark"])("lists every %s colour the theme writes, with the same value", (mode) => {
    const expected: Record<string, string> = {};
    for (const [name, value] of Object.entries(themeCssVars(DEFAULT_THEME, mode))) {
      if (name.startsWith("--orca-color-") && !PROSE_ONLY.has(name)) {
        expected[`${mode}.${name.slice("--orca-color-".length)}`] = value.toLowerCase();
      }
    }
    const actual: Record<string, string | undefined> = {};
    for (const [name, token] of ds.colors) {
      if (name.startsWith(`${mode}.`)) actual[name] = hex(token);
    }
    expect(actual).toEqual(expected);
  });

  it("has only light, dark and the primary alias, which is the light brand", () => {
    expect([...ds.colors.keys()].filter((k) => k !== "primary" && !/^(light|dark)\./.test(k))).toEqual([]);
    expect(hex(ds.colors.get("primary"))).toBe(themeCssVars(DEFAULT_THEME, "light")["--orca-color-brand"].toLowerCase());
  });

  it("uses the theme's font families and base size", () => {
    const family = (stack: string) => stack.split(",")[0].replace(/["']/g, "").trim();
    for (const [name, token] of ds.typography) {
      const stack = name.startsWith("mono-")
        ? DEFAULT_THEME.typography.monoFontFamily
        : DEFAULT_THEME.typography.fontFamily;
      expect(token.fontFamily, `typography.${name}`).toBe(family(stack));
    }
    expect(px(ds.typography.get("body-md")?.fontSize), "typography.body-md").toBe(
      `${DEFAULT_THEME.typography.baseSizePx}px`,
    );
  });

  it("derives the radii from the theme's radius like --orca-radius-*", () => {
    const vars = themeCssVars(DEFAULT_THEME, "light");
    expect(px(ds.rounded.get("sm")), "rounded.sm").toBe(vars["--orca-radius-sm"]);
    expect(px(ds.rounded.get("md")), "rounded.md").toBe(vars["--orca-radius"]);
    expect(px(ds.rounded.get("lg")), "rounded.lg").toBe(vars["--orca-radius-lg"]);
  });

  it.each<[Density, string]>([
    ["comfortable", ""],
    ["compact", "compact."],
  ])("lists exactly the %s density scale", (density, prefix) => {
    const expected: Record<string, string> = {};
    for (const [name, value] of Object.entries(themeCssVars({ ...DEFAULT_THEME, density }, "light"))) {
      if (isSpacingVar(name)) expected[`${prefix}${name.slice("--orca-".length)}`] = value;
    }
    const actual: Record<string, string | undefined> = {};
    for (const [name, token] of ds.spacing) {
      const inGroup = prefix ? name.startsWith(prefix) : !name.includes(".");
      if (inGroup) actual[name] = px(token);
    }
    expect(actual).toEqual(expected);
  });

  it("matches the Modal size widths", () => {
    const actual = [...ds.spacing].filter(([name]) => name.startsWith("modal-width."));
    expect(Object.fromEntries(actual.map(([name, token]) => [name, px(token)]))).toEqual(
      Object.fromEntries(Object.entries(MODAL_WIDTHS).map(([size, w]) => [`modal-width.${size}`, `${w}px`])),
    );
  });

  it.each<[ColorMode, string]>([
    ["light", ""],
    ["dark", "-dark"],
  ])("matches what the antd theme sets for buttons and tables in %s mode", (mode, suffix) => {
    const antd = orcaAntdTheme(DEFAULT_THEME, mode).components!;
    const prop = (component: string, key: string) => ds.components.get(component)?.properties.get(key);
    expect(hex(prop(`button-primary${suffix}`, "textColor")), "button-primary text").toBe(
      String(antd.Button!.primaryColor).toLowerCase(),
    );
    expect(hex(prop(`button-danger${suffix}`, "textColor")), "button-danger text").toBe(
      String(antd.Button!.dangerColor).toLowerCase(),
    );
    expect(hex(prop(`table-header${suffix}`, "backgroundColor")), "table-header background").toBe(
      String(antd.Table!.headerBg).toLowerCase(),
    );
    if (mode === "light") {
      expect(px(prop("button-sm", "rounded") as ResolvedDimension), "button-sm rounded").toBe(
        `${antd.Button!.borderRadiusSM}px`,
      );
    }
  });
});
