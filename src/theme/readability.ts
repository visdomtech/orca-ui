/**
 * WCAG AA contrast check for a draft theme. It tests the same text-on-fill
 * pairs DESIGN.md's component tokens list, plus body and muted text on the page
 * and card backgrounds, in each colour mode. It only reports: nothing in the
 * theme pipeline blocks on it. No node or DOM imports.
 */

import { contrastRatio, themeColorVars } from "./css";
import { componentTokens } from "./designTokens";
import { PALETTE_FIELDS, isHexColor, type ColorMode, type OrcaTheme } from "./model";

export interface ReadabilityWarning {
  mode: ColorMode;
  /** Colour role of the text, such as "brand-contrast". */
  foreground: string;
  /** Colour role of the fill behind it, such as "brand". */
  background: string;
  foregroundHex: string;
  backgroundHex: string;
  /** Contrast ratio to two decimals. */
  ratio: number;
  /** WCAG AA for normal text. */
  minimum: 4.5;
  /** Component names from DESIGN.md, or a plain label for the base pairs. */
  usedBy: string[];
}

const MINIMUM = 4.5;

/** Body and muted text on the two page backgrounds. */
const BASE_PAIRS: { foreground: string; background: string; label: string }[] = [
  { foreground: "text", background: "surface", label: "body text" },
  { foreground: "text", background: "canvas", label: "body text" },
  { foreground: "text-muted", background: "surface", label: "muted text" },
  { foreground: "text-muted", background: "canvas", label: "muted text" },
];

function hasValidPalette(theme: OrcaTheme, mode: ColorMode): boolean {
  const palette = theme?.palettes?.[mode] as unknown as Record<string, unknown> | undefined;
  return !!palette && PALETTE_FIELDS.every((field) => isHexColor(palette[field]));
}

/**
 * Returns every text and fill pair of `theme` that falls under 4.5:1, merged
 * per colour mode and pair. A mode whose palette is not all valid hex colours
 * is skipped. Never throws.
 */
export function themeReadabilityWarnings(theme: OrcaTheme): ReadabilityWarning[] {
  const warnings: ReadabilityWarning[] = [];
  for (const mode of ["light", "dark"] as const) {
    if (!hasValidPalette(theme, mode)) continue;
    const vars = themeColorVars(theme.palettes[mode], mode) as Record<string, string>;
    const pairs = new Map<string, { foreground: string; background: string; usedBy: string[] }>();
    const add = (foreground: string, background: string, name: string) => {
      const key = `${foreground}\u0000${background}`;
      const pair = pairs.get(key) ?? { foreground, background, usedBy: [] };
      if (!pair.usedBy.includes(name)) pair.usedBy.push(name);
      pairs.set(key, pair);
    };

    for (const { foreground, background, label } of BASE_PAIRS) add(foreground, background, label);
    for (const component of componentTokens()) {
      if (component.mode !== mode) continue;
      const color = (key: string) => {
        const value = component.props.find((prop) => prop.key === key)?.value;
        return value && "color" in value ? value.color : undefined;
      };
      const foreground = color("textColor");
      const background = color("backgroundColor");
      if (foreground && background) add(foreground, background, component.name);
    }

    for (const pair of pairs.values()) {
      const foregroundHex = vars[`--orca-color-${pair.foreground}`].toUpperCase();
      const backgroundHex = vars[`--orca-color-${pair.background}`].toUpperCase();
      const ratio = contrastRatio(foregroundHex, backgroundHex);
      if (ratio >= MINIMUM) continue;
      warnings.push({
        mode,
        foreground: pair.foreground,
        background: pair.background,
        foregroundHex,
        backgroundHex,
        ratio: Math.round(ratio * 100) / 100,
        minimum: MINIMUM,
        usedBy: pair.usedBy,
      });
    }
  }
  return warnings;
}
