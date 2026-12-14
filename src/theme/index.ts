/**
 * Public surface of the shared theme module. Everything the host, a standalone
 * sub-app entry, or a chart needs comes from here.
 */

export {
  THEME_SCHEMA_VERSION,
  PALETTE_FIELDS,
  isHexColor,
  newestTheme,
  parseTheme,
  parseThemeJSON,
} from "./model";
export type { ColorMode, DefaultMode, Density, OrcaTheme, ThemePalette, ThemePalettes, ThemeTypography } from "./model";

export { DEFAULT_THEME } from "./default";

export {
  DENSITY_SCALE,
  MODE_ATTRIBUTE,
  alpha,
  applyThemeVars,
  contrastOn,
  contrastRatio,
  mix,
  themeCssVars,
} from "./css";
export type { ThemeVars } from "./css";

export { themeReadabilityWarnings } from "./readability";
export type { ReadabilityDraft, ReadabilityWarning, ThemeReadability } from "./readability";

export {
  THEME_CACHE_KEY,
  THEME_MODE_KEY,
  THEME_SNAPSHOT_ID,
  activeThemeState,
  applyTheme,
  readCachedTheme,
  readInjectedTheme,
  readModePreference,
  resolveMode,
  resolveStartupTheme,
  startThemePolling,
  systemColorMode,
  watchSystemMode,
  writeCachedTheme,
  writeModePreference,
} from "./runtime";

export { OrcaThemeProvider, useOrcaTheme } from "./OrcaThemeProvider";
export type { OrcaThemeProviderProps } from "./OrcaThemeProvider";
export { OrcaStandaloneRoot } from "./OrcaStandaloneRoot";
export type { OrcaStandaloneRootProps } from "./OrcaStandaloneRoot";
