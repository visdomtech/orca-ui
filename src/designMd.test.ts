import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { lint, type ResolvedDimension } from "@google/design.md/linter";
import { theme as antdTheme } from "antd";
import { describe, expect, it } from "vitest";

import { orcaAntdTheme } from "./antdTheme";
import { MODAL_WIDTHS } from "./modalWidths";
import { themeCssVars } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import { designMdFrontMatter, replaceFrontMatter } from "./theme/designMd";
import { PROSE_ONLY, RADIUS, SPACING } from "./theme/designTokens";
import type { ColorMode } from "./theme/model";

/**
 * DESIGN.md (repo root, shipped in the package) describes the theme to coding
 * agents. Its front matter is generated from the theme code (`bun run
 * design:generate`), so the first test fails whenever the two drift apart. The
 * checks below cover what generation cannot: the prose, the antd adapter and
 * the var() fallbacks across the repo.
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
// new variable fails "accounts for every theme variable" until it is listed in
// src/theme/designTokens.ts (SPACING, RADIUS or PROSE_ONLY) or added to FONT here.
const FONT = new Set(["--orca-font-family", "--orca-font-mono", "--orca-font-size"]);
/** Variables whose fallback in src/styles.css may be antd's matching variable instead of a literal. */
const ANTD_FALLBACKS: Record<string, string> = {
  "--orca-color-brand-hover": "var(--ant-color-primary-hover)",
  "--orca-color-brand-active": "var(--ant-color-primary-active)",
};
const isColorToken = (name: string) => name.startsWith("--orca-color-") && !PROSE_ONLY.has(name);

describe("DESIGN.md", () => {
  it("front matter is generated from the theme code", () => {
    // The same swap the generator makes, so the two can't disagree about the fences.
    const regenerated = replaceFrontMatter(designMd, designMdFrontMatter(DEFAULT_THEME));
    expect(regenerated, "DESIGN.md tokens are out of date: run `bun run design:generate`").toBe(designMd);
  });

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
    expect(
      unaccounted,
      "theme variables DESIGN.md does not list: add each to SPACING, RADIUS or PROSE_ONLY in src/theme/designTokens.ts (font variables: FONT in this file), then run `bun run design:generate`",
    ).toEqual([]);
    for (const name of PROSE_ONLY) expect(prose, name).toContain(name);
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
