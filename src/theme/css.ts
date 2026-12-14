/**
 * Derivation of every semantic CSS variable from the theme contract. This is
 * the single implementation used by the inline bootstrap (before first paint),
 * the React provider (later updates), charts, and the antd adapter. Nothing here
 * touches the DOM; `applyThemeVars` is the only writer.
 */

import type { ColorMode, Density, OrcaTheme, ThemePalette } from "./model";

/** Root attribute that exposes the resolved color mode to CSS and components. */
export const MODE_ATTRIBUTE = "data-orca-color-mode";

export type ThemeVars = Record<`--orca-${string}`, string>;

interface DensityScale {
  controlHeight: number;
  controlHeightSM: number;
  controlHeightLG: number;
  rowHeight: number;
  cardPadding: number;
  formGap: number;
  toolbarGap: number;
  containerPadding: number;
  overlayPadding: number;
  space1: number;
  space2: number;
  space3: number;
  space4: number;
}

/**
 * Geometry that follows `density`. Structural sizes (sidebar widths, grids,
 * breakpoints, viewport units) stay in CSS on purpose: they describe layout,
 * not density.
 */
export const DENSITY_SCALE: Record<Density, DensityScale> = {
  comfortable: {
    controlHeight: 32,
    controlHeightSM: 26,
    controlHeightLG: 40,
    rowHeight: 44,
    cardPadding: 20,
    formGap: 16,
    toolbarGap: 8,
    containerPadding: 24,
    overlayPadding: 20,
    space1: 4,
    space2: 8,
    space3: 12,
    space4: 16,
  },
  compact: {
    controlHeight: 28,
    controlHeightSM: 24,
    controlHeightLG: 36,
    rowHeight: 36,
    cardPadding: 14,
    formGap: 10,
    toolbarGap: 6,
    containerPadding: 16,
    overlayPadding: 14,
    space1: 2,
    space2: 6,
    space3: 8,
    space4: 12,
  },
};

function rgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function toHex(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0");
}

/** `weight` is the share of `b`: mix("#000000", "#ffffff", 0.5) is mid grey. */
export function mix(a: string, b: string, weight: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return "#" + toHex(ar + (br - ar) * weight) + toHex(ag + (bg - ag) * weight) + toHex(ab + (bb - ab) * weight);
}

/** A translucent form of `hex`, for focus rings and hover washes. */
export function alpha(hex: string, opacity: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/** WCAG 2.x relative luminance of a #RRGGBB colour, from 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast ratio of two #RRGGBB colours, from 1 to 21, in either order.
 * Any other input gives NaN, so check `isHexColor` first.
 */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `hex`. */
export function contrastOn(hex: string): string {
  // 0.179 is where dark ink and white meet at the same contrast ratio; above it
  // dark ink reads better, below it white does.
  return relativeLuminance(hex) > 0.179 ? "#14161A" : "#FFFFFF";
}

/** Semantic tone tokens derived from one palette. */
function toneVars(name: string, color: string, palette: ThemePalette): ThemeVars {
  return {
    [`--orca-color-${name}`]: color,
    [`--orca-color-${name}-soft`]: mix(color, palette.surface, 0.88),
    [`--orca-color-${name}-strong`]: mix(color, palette.text, 0.45),
    [`--orca-color-${name}-contrast`]: contrastOn(color),
  } as ThemeVars;
}

/**
 * Hovered and pressed shades of a solid fill. They move away from the fill's
 * label colour, so the label keeps its contrast in every state: toward `text`
 * when the label contrasts with `text`, otherwise toward `surface`.
 */
export function fillStates(
  color: string,
  palette: ThemePalette,
  mode: ColorMode,
): { hover: string; active: string } {
  const weight = mode === "light" ? 0.12 : 0.16;
  const away = contrastOn(palette.text) === contrastOn(color) ? palette.text : palette.surface;
  return { hover: mix(color, away, weight), active: mix(color, away, weight * 1.8) };
}

function fillStateVars(name: string, color: string, palette: ThemePalette, mode: ColorMode): ThemeVars {
  const { hover, active } = fillStates(color, palette, mode);
  return { [`--orca-color-${name}-hover`]: hover, [`--orca-color-${name}-active`]: active } as ThemeVars;
}

/** antd's small button radius is the theme radius plus this offset. */
export const BUTTON_SM_RADIUS_OFFSET = -1;

/**
 * The palette-derived variables of one palette (the colours plus the overlay
 * shadow): the part of themeCssVars that needs no typography, radius or
 * density, so a draft theme's colours can be checked while the rest of it is
 * still being edited.
 */
export function themeColorVars(palette: ThemePalette, mode: ColorMode): ThemeVars {
  return {
    "--orca-color-brand": palette.brand,
    ...fillStateVars("brand", palette.brand, palette, mode),
    "--orca-color-brand-soft": mix(palette.brand, palette.surface, 0.88),
    "--orca-color-brand-contrast": contrastOn(palette.brand),
    "--orca-color-accent": palette.accent,
    "--orca-color-accent-soft": mix(palette.accent, palette.surface, 0.88),
    "--orca-color-canvas": palette.canvas,
    "--orca-color-surface": palette.surface,
    "--orca-color-surface-raised": mix(palette.surface, palette.text, mode === "light" ? 0.02 : 0.06),
    "--orca-color-text": palette.text,
    "--orca-color-text-muted": palette.textMuted,
    "--orca-color-border": palette.border,
    "--orca-color-border-strong": mix(palette.border, palette.text, 0.18),
    "--orca-color-focus-ring": alpha(palette.brand, 0.32),
    "--orca-shadow-overlay":
      mode === "light"
        ? "0 12px 32px rgba(27, 26, 23, 0.14), 0 2px 6px rgba(27, 26, 23, 0.08)"
        : "0 12px 32px rgba(0, 0, 0, 0.55), 0 2px 6px rgba(0, 0, 0, 0.4)",
    ...toneVars("success", palette.success, palette),
    ...toneVars("warning", palette.warning, palette),
    ...toneVars("danger", palette.danger, palette),
    // The solid danger button's hovered and pressed fills.
    ...fillStateVars("danger", palette.danger, palette, mode),
    ...toneVars("info", palette.info, palette),
  } as ThemeVars;
}

/**
 * Returns the complete variable set for one theme in one color mode. Values are
 * deterministic: the same theme and mode always produce the same object, so the
 * provider can memoize it per theme revision.
 */
export function themeCssVars(theme: OrcaTheme, mode: ColorMode): ThemeVars {
  const scale = DENSITY_SCALE[theme.density] ?? DENSITY_SCALE.comfortable;
  const radius = theme.radiusPx;

  return {
    ...themeColorVars(theme.palettes[mode], mode),
    "--orca-font-family": theme.typography.fontFamily,
    "--orca-font-mono": theme.typography.monoFontFamily,
    "--orca-font-size": `${theme.typography.baseSizePx}px`,
    "--orca-radius": `${radius}px`,
    "--orca-radius-sm": `${Math.max(radius - 2, 0)}px`,
    "--orca-radius-lg": `${radius + 4}px`,
    "--orca-space-1": `${scale.space1}px`,
    "--orca-space-2": `${scale.space2}px`,
    "--orca-space-3": `${scale.space3}px`,
    "--orca-space-4": `${scale.space4}px`,
    "--orca-control-height": `${scale.controlHeight}px`,
    "--orca-control-height-sm": `${scale.controlHeightSM}px`,
    "--orca-control-height-lg": `${scale.controlHeightLG}px`,
    "--orca-row-height": `${scale.rowHeight}px`,
    "--orca-card-padding": `${scale.cardPadding}px`,
    "--orca-form-gap": `${scale.formGap}px`,
    "--orca-toolbar-gap": `${scale.toolbarGap}px`,
    "--orca-container-padding": `${scale.containerPadding}px`,
    "--orca-overlay-padding": `${scale.overlayPadding}px`,
  } as ThemeVars;
}

/**
 * Writes every variable onto the document root and records the resolved mode.
 * Root-level writes are what let portaled overlays inherit the theme: custom
 * properties do not cross a portal boundary otherwise.
 */
export function applyThemeVars(vars: ThemeVars, mode: ColorMode, root: HTMLElement): void {
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value);
  }
  root.setAttribute(MODE_ATTRIBUTE, mode);
  // Native scrollbars, date pickers and autofill follow this, not the variables.
  root.style.colorScheme = mode;
}
