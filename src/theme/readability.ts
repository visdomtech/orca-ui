/**
 * WCAG AA contrast check for a draft theme. It tests the same text-on-fill
 * pairs DESIGN.md's component tokens list, plus body and muted text on the page
 * and card backgrounds, in each colour mode. It only reports: nothing in the
 * theme pipeline blocks on it. No node or DOM imports.
 */

import { contrastRatio, themeColorVars } from "./css";
import { componentTokens } from "./designTokens";
import { PALETTE_FIELDS, isHexColor, type ColorMode, type ThemePalette } from "./model";

export interface ReadabilityWarning {
  mode: ColorMode;
  /** Role of the text colour, the suffix of an --orca-color-* variable such as "brand-contrast". */
  foreground: string;
  /** Role of the fill behind it, such as "brand". */
  background: string;
  foregroundHex: string;
  backgroundHex: string;
  /** Contrast ratio rounded down to two decimals, so it always reads as under `minimum`. */
  ratio: number;
  /** WCAG AA for normal text: 4.5. */
  minimum: number;
  /**
   * DESIGN.md component names, or "body text" / "muted text" for the base
   * pairs. For display: the names can change in a minor release.
   */
  usedBy: string[];
}

export interface ThemeReadability {
  /** Pairs under 4.5:1 in the checked modes. Empty means every checked mode passed. */
  warnings: ReadabilityWarning[];
  /**
   * Modes not checked because their palette is missing or has a colour that is
   * not #RRGGBB, as while an admin is still typing one. Show these as "not
   * checked", not as passing; to avoid flicker while typing, a page can keep
   * the mode's last result on screen, marked as out of date.
   */
  unchecked: ColorMode[];
}

/**
 * A theme document or a draft of one: only the palettes are read. A field
 * cleared to null or undefined counts as not filled in.
 */
export interface ReadabilityDraft {
  palettes?: { [M in ColorMode]?: { [F in keyof ThemePalette]?: string | null | undefined } | null | undefined } | null | undefined;
}

const MINIMUM = 4.5;
const MODES: readonly ColorMode[] = ["light", "dark"];

/** Body and muted text on the two page backgrounds. */
const BASE_PAIRS: { foreground: string; background: string; label: string }[] = [
  { foreground: "text", background: "surface", label: "body text" },
  { foreground: "text", background: "canvas", label: "body text" },
  { foreground: "text-muted", background: "surface", label: "muted text" },
  { foreground: "text-muted", background: "canvas", label: "muted text" },
];

function validPalette(draft: ReadabilityDraft | null | undefined, mode: ColorMode): ThemePalette | undefined {
  const palette = draft?.palettes?.[mode] as Record<string, unknown> | null | undefined;
  return palette && PALETTE_FIELDS.every((field) => isHexColor(palette[field]))
    ? (palette as unknown as ThemePalette)
    : undefined;
}

/**
 * Checks a theme, or an admin's unfinished draft of one, for text that falls
 * under WCAG AA's 4.5:1. It tests the text-on-fill pairs of DESIGN.md's
 * components plus body and muted text on the page and card backgrounds, in
 * each colour mode, and merges a pair used by several components into one
 * warning. It only reports: nothing in the theme pipeline blocks on it.
 * Never throws.
 */
export function checkThemeReadability(theme: ReadabilityDraft | null | undefined): ThemeReadability {
  const warnings: ReadabilityWarning[] = [];
  const unchecked: ColorMode[] = [];
  for (const mode of MODES) {
    const palette = validPalette(theme, mode);
    if (!palette) {
      unchecked.push(mode);
      continue;
    }
    const vars: Partial<Record<string, string>> = themeColorVars(palette, mode);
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
      const foreground = vars[`--orca-color-${pair.foreground}`];
      const background = vars[`--orca-color-${pair.background}`];
      // A role the theme does not define, or an rgba() one; a test keeps designTokens.ts free of both.
      if (!isHexColor(foreground) || !isHexColor(background)) continue;
      const foregroundHex = foreground.toUpperCase();
      const backgroundHex = background.toUpperCase();
      const ratio = contrastRatio(foregroundHex, backgroundHex);
      if (ratio >= MINIMUM) continue;
      warnings.push({
        mode,
        foreground: pair.foreground,
        background: pair.background,
        foregroundHex,
        backgroundHex,
        ratio: Math.floor(ratio * 100) / 100,
        minimum: MINIMUM,
        usedBy: pair.usedBy,
      });
    }
  }
  return { warnings, unchecked };
}
