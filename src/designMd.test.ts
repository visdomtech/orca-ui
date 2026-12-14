import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { lint, type ResolvedDimension } from "@google/design.md/linter";
import { theme as antdTheme } from "antd";
import { describe, expect, it } from "vitest";

import { orcaAntdTheme } from "./antdTheme";
import { MODAL_WIDTHS } from "./modalWidths";
import { DENSITY_SCALE, themeCssVars } from "./theme/css";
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
const guidePath = fileURLToPath(new URL("../docs/guide/orca-theme.md", import.meta.url));
const srcDir = fileURLToPath(new URL(".", import.meta.url));
const repoDir = fileURLToPath(new URL("..", import.meta.url));
const designMd = readFileSync(designMdPath, "utf8");
// filePath lets the linter resolve the document's `@docs/...` references.
const report = lint(designMd, { filePath: designMdPath });
const ds = report.designSystem;
/** The prose after the YAML front matter. */
const prose = designMd.slice(designMd.indexOf("\n---", 4) + 4);

const px = (d: ResolvedDimension | undefined) => (d ? `${d.value}${d.unit}` : undefined);
const hex = (value: unknown) => (value as { hex?: string } | undefined)?.hex?.toLowerCase();

// Every variable themeCssVars writes falls in exactly one of these groups, so a
// new variable fails "accounts for every theme variable" until it is documented.
/** DESIGN.md spacing names for the DENSITY_SCALE fields; they match the --orca-* variables. */
const SPACING: Record<keyof (typeof DENSITY_SCALE)[Density], string> = {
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
const RADIUS: Record<string, string> = { "--orca-radius-sm": "sm", "--orca-radius": "md", "--orca-radius-lg": "lg" };
const FONT = new Set(["--orca-font-family", "--orca-font-mono", "--orca-font-size"]);
/** rgba variables DESIGN.md names in prose instead of listing as tokens. */
const PROSE_ONLY = new Set(["--orca-color-focus-ring", "--orca-shadow-overlay"]);
/** Variables whose fallback in src/styles.css may be antd's matching variable instead of a literal. */
const ANTD_FALLBACKS: Record<string, string> = {
  "--orca-color-brand-hover": "var(--ant-color-primary-hover)",
  "--orca-color-brand-active": "var(--ant-color-primary-active)",
};
const isColorToken = (name: string) => name.startsWith("--orca-color-") && !PROSE_ONLY.has(name);

describe("DESIGN.md", () => {
  it("lints without errors or warnings, including its file references", () => {
    // token-summary is the one finding every document gets; any other info
    // (an empty or omitted group) is worth knowing about too.
    expect(report.findings.filter((f) => f.rule !== "token-summary")).toEqual([]);
  });

  it("accounts for every theme variable", () => {
    const spacing = new Set(Object.values(SPACING).map((name) => `--orca-${name}`));
    const unaccounted = Object.keys(themeCssVars(DEFAULT_THEME, "light")).filter(
      (name) => !isColorToken(name) && !PROSE_ONLY.has(name) && !(name in RADIUS) && !FONT.has(name) && !spacing.has(name),
    );
    expect(unaccounted).toEqual([]);
    for (const name of PROSE_ONLY) expect(prose, name).toContain(name);
  });

  it.each<ColorMode>(["light", "dark"])("lists every %s colour the theme writes, with the same value", (mode) => {
    const expected: Record<string, string> = {};
    for (const [name, value] of Object.entries(themeCssVars(DEFAULT_THEME, mode))) {
      if (isColorToken(name)) expected[`${mode}.${name.slice("--orca-color-".length)}`] = value.toLowerCase();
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
    expect(ds.typography.get("mono-sm"), "typography.mono-sm").toBeDefined();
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
    const vars: Record<string, string> = themeCssVars(DEFAULT_THEME, "light");
    expect([...ds.rounded.keys()].sort()).toEqual([...Object.values(RADIUS), "full"].sort());
    for (const [name, token] of Object.entries(RADIUS)) {
      expect(px(ds.rounded.get(token)), `rounded.${token}`).toBe(vars[name]);
    }
  });

  it("groups spacing only as comfortable, compact and modal-width", () => {
    expect([...ds.spacing.keys()].filter((k) => !/^(compact\.|modal-width\.)?[^.]+$/.test(k))).toEqual([]);
  });

  it.each<[Density, string]>([
    ["comfortable", ""],
    ["compact", "compact."],
  ])("lists exactly the %s density scale", (density, prefix) => {
    const vars = themeCssVars({ ...DEFAULT_THEME, density }, "light");
    const expected: Record<string, string> = {};
    for (const name of Object.values(SPACING)) expected[`${prefix}${name}`] = vars[`--orca-${name}`];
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
    const config = orcaAntdTheme(DEFAULT_THEME, mode);
    const antd = config.components!;
    const button = antd.Button!;
    // Solid buttons' hovered and pressed fills come from these variables (src/styles.css).
    const vars = themeCssVars(DEFAULT_THEME, mode);
    const prop = (component: string, key: string) => ds.components.get(component)?.properties.get(key);
    const pairs: [string, string, unknown][] = [
      [`button-primary${suffix}`, "backgroundColor", antdTheme.getDesignToken(config).colorPrimary],
      [`button-primary${suffix}-hover`, "backgroundColor", vars["--orca-color-brand-hover"]],
      [`button-primary${suffix}-active`, "backgroundColor", vars["--orca-color-brand-active"]],
      [`button-primary${suffix}`, "textColor", button.primaryColor],
      [`button-danger${suffix}`, "backgroundColor", button.colorError],
      [`button-danger${suffix}-hover`, "backgroundColor", vars["--orca-color-danger-hover"]],
      [`button-danger${suffix}-active`, "backgroundColor", vars["--orca-color-danger-active"]],
      [`button-danger${suffix}`, "textColor", button.dangerColor],
      [`table-header${suffix}`, "backgroundColor", antd.Table!.headerBg],
    ];
    for (const [component, key, value] of pairs) {
      expect(hex(prop(component, key)), `${component} ${key}`).toBe(String(value).toLowerCase());
    }
    if (mode === "light") {
      expect(px(prop("button-sm", "rounded") as ResolvedDimension), "button-sm rounded").toBe(
        `${button.borderRadiusSM}px`,
      );
    }
  });

  it("repeats token values in the prose correctly", () => {
    const light = themeCssVars(DEFAULT_THEME, "light");
    const colours = [...prose.matchAll(/`([a-z-]+)`(?:,\s*|\s*\()(#[0-9A-Fa-f]{6})/g)];
    expect(colours.length, "colour mentions found").toBeGreaterThanOrEqual(5);
    for (const [, name, value] of colours) {
      expect(value.toLowerCase(), `prose ${name}`).toBe(light[`--orca-color-${name}`]?.toLowerCase());
    }

    const modal = /`Modal` \(`size` ([^)]*)\)/.exec(prose)?.[1] ?? "";
    expect(Object.fromEntries([...modal.matchAll(/(sm|md|lg|xl) (\d+)px/g)].map(([, s, w]) => [s, Number(w)]))).toEqual(
      MODAL_WIDTHS,
    );

    const types = [...prose.matchAll(/\*\*([a-z-]+)(?:\*\*)? \((\d+)px, (\d+)/g)];
    expect(types.length, "type-scale mentions found").toBe(ds.typography.size - 1); // mono-sm has no bullet
    for (const [, name, size, weight] of types) {
      const token = ds.typography.get(name);
      expect([px(token?.fontSize), token?.fontWeight], `prose ${name}`).toEqual([`${size}px`, Number(weight)]);
    }

    const motions = [...prose.matchAll(/\*\*([a-z-]+) \((\d+ms)\)/g)];
    expect(motions.length, "motion mentions found").toBe(ds.motion?.size);
    for (const [, name, duration] of motions) {
      expect(ds.motion?.get(name)?.duration, `prose ${name}`).toBe(duration);
    }
  });

  it("uses the built-in default as every var() fallback in DESIGN.md, the guide and src", () => {
    const vars: Record<string, string | undefined> = themeCssVars(DEFAULT_THEME, "light");
    const files = [
      designMdPath,
      guidePath,
      ...readdirSync(srcDir, { recursive: true, encoding: "utf8" })
        .filter((f) => /\.(ts|tsx|css)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("_compiled.css"))
        .map((f) => join(srcDir, f)),
    ];
    const wrong: string[] = [];
    for (const file of files) {
      const uses = readFileSync(file, "utf8").matchAll(/var\((--orca-[a-z0-9-]+),\s*(var\(--ant-[a-z0-9-]+\)|[^)]+?)\s*\)/g);
      for (const [, name, fallback] of uses) {
        if (PROSE_ONLY.has(name)) continue;
        // antd's own variable for the same thing follows the mode; only these pairs.
        if (fallback.startsWith("var(--ant-")) {
          if (ANTD_FALLBACKS[name] !== fallback || !file.endsWith("styles.css")) wrong.push(`${relative(repoDir, file)}: ${name}, ${fallback}`);
          continue;
        }
        if (vars[name]?.toLowerCase() !== fallback.toLowerCase()) {
          wrong.push(`${relative(repoDir, file)}: ${name}, ${fallback}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
