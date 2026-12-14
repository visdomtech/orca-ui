/**
 * The public theme contract shared by the Orca host, every federated sub-app,
 * and the backend validator (`service/theme`). Keep it brand-level: color mode,
 * two semantic palettes, typography, radius, and density. Library tokens
 * (antd and friends) are derived from these, never published as the contract.
 */

declare global {
  interface Window {
    /** The theme the inline bootstrap applied, reused by the React provider. */
    __ORCA_THEME__?: OrcaTheme;
  }
}

export const THEME_SCHEMA_VERSION = 1;

export type ColorMode = "light" | "dark";
export type DefaultMode = ColorMode | "system";
export type Density = "comfortable" | "compact";

export interface ThemePalette {
  brand: string;
  accent: string;
  canvas: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

export interface ThemePalettes {
  light: ThemePalette;
  dark: ThemePalette;
}

export interface ThemeTypography {
  fontFamily: string;
  monoFontFamily: string;
  baseSizePx: number;
}

export interface OrcaTheme {
  schemaVersion: number;
  revision: string;
  publishedOn: string;
  defaultMode: DefaultMode;
  palettes: ThemePalettes;
  typography: ThemeTypography;
  radiusPx: number;
  density: Density;
  /** Additive fields from a newer publisher survive untouched. */
  [key: string]: unknown;
}

export const PALETTE_FIELDS = [
  "brand",
  "accent",
  "canvas",
  "surface",
  "text",
  "textMuted",
  "border",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const HEX = /^#[0-9a-f]{6}$/i;
const FONT = /^[\w\s,'"-]+$/;

/** True for a six-digit hex color; the only color form the contract accepts. */
export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

/** Mirrors the backend bounds so a hand-edited cache cannot break rendering. */
function isFontList(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 200 &&
    FONT.test(value) &&
    value.split(",").length <= 8
  );
}

function isPalette(value: unknown): value is ThemePalette {
  if (!value || typeof value !== "object") return false;
  return PALETTE_FIELDS.every((field) => isHexColor((value as Record<string, unknown>)[field]));
}

/**
 * Validates an unknown value as a theme document. Returns the document when it
 * is safe to apply and `null` otherwise, so a stale or corrupt cache always
 * falls through to the next source in the fallback order.
 */
export function parseTheme(value: unknown): OrcaTheme | null {
  if (!value || typeof value !== "object") return null;
  const doc = value as Record<string, unknown>;
  if (doc.schemaVersion !== THEME_SCHEMA_VERSION) return null;
  if (typeof doc.revision !== "string" || doc.revision === "") return null;
  if (typeof doc.publishedOn !== "string" || doc.publishedOn === "") return null;
  if (doc.defaultMode !== "light" && doc.defaultMode !== "dark" && doc.defaultMode !== "system") {
    return null;
  }
  if (doc.density !== "comfortable" && doc.density !== "compact") return null;
  const palettes = doc.palettes as Record<string, unknown> | undefined;
  if (!palettes || !isPalette(palettes.light) || !isPalette(palettes.dark)) return null;
  const typography = doc.typography as Record<string, unknown> | undefined;
  if (!typography) return null;
  const { fontFamily, monoFontFamily, baseSizePx } = typography;
  if (!isFontList(fontFamily) || !isFontList(monoFontFamily)) return null;
  if (!inRange(baseSizePx, BASE_SIZE_PX)) return null;
  if (!inRange(doc.radiusPx, RADIUS_PX)) return null;
  return doc as OrcaTheme;
}

/** The base font size parseTheme accepts, in px. */
export const BASE_SIZE_PX = { min: 12, max: 20 } as const;
/** The corner radius parseTheme accepts, in px. */
export const RADIUS_PX = { min: 0, max: 32 } as const;

/** True for a number within `range`, ends included. */
export function inRange(value: unknown, range: { min: number; max: number }): value is number {
  return typeof value === "number" && value >= range.min && value <= range.max;
}

/** Reads a JSON string; returns null on parse or validation failure. */
export function parseThemeJSON(raw: string | null | undefined): OrcaTheme | null {
  if (!raw) return null;
  try {
    return parseTheme(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Returns the newer of two valid themes. Publication time decides, so a
 * rollback published later always wins over the revision it replaced.
 */
export function newestTheme(a: OrcaTheme | null, b: OrcaTheme | null): OrcaTheme | null {
  if (!a) return b;
  if (!b) return a;
  const at = Date.parse(a.publishedOn);
  const bt = Date.parse(b.publishedOn);
  if (Number.isNaN(at)) return b;
  if (Number.isNaN(bt)) return a;
  return at >= bt ? a : b;
}
