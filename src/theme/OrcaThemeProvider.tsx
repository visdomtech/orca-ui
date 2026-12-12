/**
 * The one theme root in an application. The host mounts it once around the
 * router; a standalone sub-app entry mounts `OrcaStandaloneRoot` instead.
 * Federated remotes never mount a theme root: they inherit the antd context and
 * the root CSS variables from the host document.
 */

import { App, ConfigProvider } from "antd";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { orcaAntdTheme } from "../antdTheme";
import { DEFAULT_THEME } from "./default";
import { newestTheme, parseTheme, type ColorMode, type DefaultMode, type OrcaTheme } from "./model";
import {
  applyTheme,
  readModePreference,
  startThemePolling,
  systemColorMode,
  watchSystemMode,
  writeModePreference,
} from "./runtime";

interface ColorModeContextValue {
  /** The theme in force. */
  theme: OrcaTheme;
  /** The resolved light or dark mode. */
  mode: ColorMode;
  /** The user preference: light, dark, or system. */
  preference: DefaultMode;
  setPreference: (mode: DefaultMode) => void;
}

const ColorModeContext = createContext<ColorModeContextValue | null>(null);

/** Reads the theme and color mode in force. Safe in any descendant of the root. */
export function useOrcaTheme(): ColorModeContextValue {
  const value = useContext(ColorModeContext);
  if (!value) {
    throw new Error("useOrcaTheme must be used inside OrcaThemeProvider or OrcaStandaloneRoot");
  }
  return value;
}

export interface OrcaThemeProviderProps {
  children: ReactNode;
  /** Start from this document instead of the injected or built-in one. */
  theme?: OrcaTheme;
  /** Theme endpoint. Pass null to disable polling (standalone entry points). */
  endpoint?: string | null;
}

function initialState(theme?: OrcaTheme): OrcaTheme {
  if (theme && parseTheme(theme)) return theme;
  const bootstrapped = typeof window === "undefined" ? undefined : window.__ORCA_THEME__;
  return parseTheme(bootstrapped) ?? DEFAULT_THEME;
}

/** Applies the published theme to the whole document and owns the single poller. */
export function OrcaThemeProvider({ children, theme: initial, endpoint = "/orcaagents/theme" }: OrcaThemeProviderProps) {
  const [theme, setTheme] = useState<OrcaTheme>(() => initialState(initial));
  const [preference, setPreferenceState] = useState<DefaultMode>(
    () => readModePreference() ?? theme.defaultMode
  );
  const [systemScheme, setSystemScheme] = useState<ColorMode>(systemColorMode);

  // The mode is derived, never stored twice: an explicit preference wins, and
  // "system" follows the OS setting tracked in state.
  const mode: ColorMode = preference === "system" ? systemScheme : preference;

  // Writes root variables, so portals, toasts, drawers, and every remote repaint
  // together. The bootstrap already applied these values before first paint;
  // this effect only handles later revisions and preference changes.
  useEffect(() => {
    applyTheme(theme, mode);
  }, [theme, mode]);

  // Track the OS setting; the derived mode decides whether it matters.
  useEffect(() => watchSystemMode(setSystemScheme), []);

  // One poller per document, owned here. Remotes never poll.
  useEffect(() => {
    if (!endpoint) return;
    return startThemePolling({
      endpoint,
      onTheme: (next) => setTheme((current) => newestTheme(current, next) ?? current),
    });
  }, [endpoint]);

  const setPreference = useCallback((next: DefaultMode) => {
    writeModePreference(next);
    setPreferenceState(next);
  }, []);

  const config = useMemo(() => orcaAntdTheme(theme, mode), [theme, mode]);
  const context = useMemo(
    () => ({ theme, mode, preference, setPreference }),
    [theme, mode, preference, setPreference]
  );

  return (
    <ColorModeContext.Provider value={context}>
      {/* The root provider is the only owner of antd's CSS variable mode. */}
      <ConfigProvider theme={config}>
        <App component={false}>{children}</App>
      </ConfigProvider>
    </ColorModeContext.Provider>
  );
}

/** Re-exported so consumers can show the resolved mode without a second import. */
export { DEFAULT_THEME } from "./default";
export type { ColorMode, DefaultMode, OrcaTheme } from "./model";
