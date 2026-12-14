import { describe, expect, it } from "vitest";

import { contrastOn, contrastRatio, relativeLuminance, themeCssVars } from "./css";
import { DEFAULT_THEME } from "./default";
import type { ColorMode } from "./model";

/** The pre-refactor contrastOn, kept as the reference the shared helper must match. */
function referenceContrastOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#14161A" : "#FFFFFF";
}

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for identical colours, in either order", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#FFFFFF", "#000000")).toBe(21);
    expect(contrastRatio("#3554E3", "#3554E3")).toBe(1);
  });

  it("has a relative luminance of 0 for black and 1 for white", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 10);
  });

  it("leaves contrastOn unchanged across every #RGB colour", () => {
    const digits = "0123456789abcdef";
    for (const r of digits) for (const g of digits) for (const b of digits) {
      const hex = `#${r}${r}${g}${g}${b}${b}`;
      expect(contrastOn(hex), hex).toBe(referenceContrastOn(hex));
    }
  });
});

describe("brand and danger fill states", () => {
  // A published theme can put a dark brand in dark mode or a light one in light
  // mode; the label then sits on the same side as `text`, not the opposite one.
  it.each<[ColorMode, "brand" | "danger", string]>([
    ["dark", "brand", "#3554E3"],
    ["light", "brand", "#8696F2"],
    ["light", "danger", "#D65C4F"],
    ["dark", "danger", "#B03A2E"],
  ])("in %s mode, %s %s keeps its label at least as readable when hovered and pressed", (mode, role, color) => {
    const theme = structuredClone(DEFAULT_THEME);
    theme.palettes[mode][role] = color;
    const vars = themeCssVars(theme, mode);
    const label = contrastOn(color);
    const rest = contrastRatio(label, color);
    for (const state of ["hover", "active"] as const) {
      const fill = vars[`--orca-color-${role}-${state}`];
      expect(contrastRatio(label, fill), `${state} ${fill}`).toBeGreaterThan(rest);
    }
  });
});
