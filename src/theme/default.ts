/**
 * The built-in theme. It is the last step of every fallback chain: used before
 * the backend answers, in standalone sub-app development, and whenever a stored
 * or injected document fails validation. Values match the pre-theme Orca chip
 * palette so a rollout is not a visual change.
 */

import type { OrcaTheme } from "./model";

export const DEFAULT_THEME: OrcaTheme = {
  schemaVersion: 1,
  revision: "builtin",
  publishedOn: "2026-01-01T00:00:00Z",
  defaultMode: "system",
  palettes: {
    light: {
      brand: "#3554E3",
      accent: "#8B6AD6",
      canvas: "#F6F5F2",
      surface: "#FFFFFF",
      text: "#1B1A17",
      textMuted: "#6B675F",
      border: "#E9E6E0",
      success: "#3E9A6E",
      warning: "#E0A93B",
      danger: "#D65C4F",
      info: "#3554E3",
    },
    dark: {
      brand: "#8696F2",
      accent: "#A58BE6",
      canvas: "#141412",
      surface: "#1C1B19",
      text: "#EDEBE6",
      textMuted: "#A39F96",
      border: "#2E2C28",
      success: "#56B98A",
      warning: "#D9A441",
      danger: "#E0705F",
      info: "#8696F2",
    },
  },
  typography: {
    fontFamily: `"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif`,
    monoFontFamily: `"JetBrains Mono", ui-monospace, Menlo, monospace`,
    baseSizePx: 14,
  },
  radiusPx: 6,
  density: "comfortable",
};
