import { describe, expect, it } from "vitest";

import { contrastOn, themeCssVars } from "./css";
import { DEFAULT_THEME } from "./default";
import type { ColorMode } from "./model";

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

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
    const rest = contrast(label, color);
    for (const state of ["hover", "active"] as const) {
      const fill = vars[`--orca-color-${role}-${state}`];
      expect(contrast(label, fill), `${state} ${fill}`).toBeGreaterThan(rest);
    }
  });
});
