/**
 * Orca Chip Palette — semantic tones derived from the active theme.
 *
 * Three values per tone: `tint` (soft background), `fg` (mid-tone text), and
 * `dot` (indicator / solid fill). Solid-variant text is chosen for contrast.
 *
 * The frozen `LIGHT_TONES` / `DARK_TONES` tables below are the pre-theme
 * values. They remain exported for remotes built against the old kit, but
 * current code must call `tonePalette(theme, mode)`.
 */

import { mix } from "./theme/css";
import type { ColorMode, OrcaTheme } from "./theme/model";
import { activeThemeState } from "./theme/runtime";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export interface TonePalette {
  tint: string;
  fg: string;
  dot: string;
  solidFg: string;
}

/** @deprecated Use `tonePalette(theme, mode)`. */
export const LIGHT_TONES: Record<Tone, TonePalette> = {
  neutral: { tint: "#F1EFEA", fg: "#5F5A52", dot: "#A39E94", solidFg: "#FFFFFF" },
  success: { tint: "#EAF5EF", fg: "#2F6B4F", dot: "#3E9A6E", solidFg: "#FFFFFF" },
  warning: { tint: "#FBF3E0", fg: "#8A6114", dot: "#E0A93B", solidFg: "#2A2008" },
  danger: { tint: "#FBECEA", fg: "#A33A30", dot: "#D65C4F", solidFg: "#FFFFFF" },
  info: { tint: "#EDF0FD", fg: "#3348B8", dot: "#3554E3", solidFg: "#FFFFFF" },
  accent: { tint: "#F2EDFB", fg: "#6544B0", dot: "#8B6AD6", solidFg: "#FFFFFF" },
};

/** @deprecated Use `tonePalette(theme, mode)`. */
export const DARK_TONES: Record<Tone, TonePalette> = {
  neutral: { tint: "#2A2926", fg: "#C9C5BC", dot: "#8A857B", solidFg: "#141412" },
  success: { tint: "#1B2A22", fg: "#8FD3B0", dot: "#56B98A", solidFg: "#141412" },
  warning: { tint: "#2D2618", fg: "#E8C277", dot: "#D9A441", solidFg: "#141412" },
  danger: { tint: "#30201D", fg: "#F0A79E", dot: "#E0705F", solidFg: "#141412" },
  info: { tint: "#1E2340", fg: "#AEB9F6", dot: "#8696F2", solidFg: "#141412" },
  accent: { tint: "#26203A", fg: "#C6B4F1", dot: "#A58BE6", solidFg: "#141412" },
};

/** @deprecated Use `tonePalette(theme, mode)`. */
export const LIGHT_SURFACE = {
  canvas: "#F6F5F2",
  surface: "#FFFFFF",
  ink: "#1B1A17",
  ink2: "#6B675F",
  line: "#E9E6E0",
  brand: "#3554E3",
} as const;

/** @deprecated Use `tonePalette(theme, mode)`. */
export const DARK_SURFACE = {
  canvas: "#141412",
  surface: "#1C1B19",
  ink: "#EDEBE6",
  ink2: "#A39F96",
  line: "#2E2C28",
  brand: "#8696F2",
} as const;

/** @deprecated Use the theme contract's `typography.fontFamily`. */
export const FONT_STACK = `"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif`;
/** @deprecated Use the theme contract's `typography.monoFontFamily`. */
export const MONO_FONT_STACK = `"JetBrains Mono", ui-monospace, Menlo, monospace`;

/** Tone colors for one theme in one color mode. */
export function tonePalette(theme: OrcaTheme, mode: ColorMode): Record<Tone, TonePalette> {
  const palette = theme.palettes[mode];
  const tones: Record<Tone, string> = {
    neutral: palette.textMuted,
    success: palette.success,
    warning: palette.warning,
    danger: palette.danger,
    info: palette.info,
    accent: palette.accent,
  };

  const result = {} as Record<Tone, TonePalette>;
  for (const [tone, color] of Object.entries(tones) as [Tone, string][]) {
    result[tone] = {
      tint: mix(color, palette.surface, 0.88),
      fg: mix(color, palette.text, 0.2),
      dot: color,
      solidFg: tone === "warning" ? mix(palette.text, "#000000", 0.2) : "#FFFFFF",
    };
  }
  return result;
}

/**
 * Tone colors for the theme in force. Components call this while rendering, so
 * a theme switch repaints them without a subscription.
 */
export function activeTonePalette(): Record<Tone, TonePalette> {
  const { theme, mode } = activeThemeState();
  return tonePalette(theme, mode);
}
