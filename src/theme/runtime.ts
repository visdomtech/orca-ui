/**
 * Client-side theme runtime: where a theme comes from, which one wins, and how
 * the chosen mode is resolved. The same module is bundled into the inline
 * bootstrap (see `bootstrap.ts`) so first paint and later updates follow one
 * code path.
 */

import { DEFAULT_THEME } from "./default";
import { applyThemeVars, themeCssVars, type ThemeVars } from "./css";
import { newestTheme, parseTheme, parseThemeJSON, type ColorMode, type DefaultMode, type OrcaTheme } from "./model";

/** Id of the inert JSON element the host shell ships and the backend fills. */
export const THEME_SNAPSHOT_ID = "orca-theme-snapshot";
/** Last valid snapshot, so a cold start with no injection still renders branded. */
export const THEME_CACHE_KEY = "orca.theme.snapshot";
/** User color-mode preference: light, dark, or system. */
export const THEME_MODE_KEY = "orca.theme.mode";

type ThemeListener = (theme: OrcaTheme) => void;

let activeTheme: OrcaTheme = DEFAULT_THEME;
let activeMode: ColorMode = "light";
let activeVars: ThemeVars = themeCssVars(DEFAULT_THEME, "light");

/**
 * The theme and mode in force right now. Charts and canvas-only renderers read
 * this instead of calling `getComputedStyle` per render; the values change only
 * when the provider applies a new revision.
 */
export function activeThemeState(): { theme: OrcaTheme; mode: ColorMode; vars: ThemeVars } {
  return { theme: activeTheme, mode: activeMode, vars: activeVars };
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The snapshot the backend injected into this HTML response. */
export function readInjectedTheme(doc: Document = document): OrcaTheme | null {
  const element = doc.getElementById(THEME_SNAPSHOT_ID);
  return parseThemeJSON(element?.textContent);
}

/** The last valid snapshot this browser saw. */
export function readCachedTheme(): OrcaTheme | null {
  return parseThemeJSON(storage()?.getItem(THEME_CACHE_KEY));
}

/** Stores a validated snapshot; invalid documents are never cached. */
export function writeCachedTheme(theme: OrcaTheme): void {
  if (!parseTheme(theme)) return;
  try {
    storage()?.setItem(THEME_CACHE_KEY, JSON.stringify(theme));
  } catch {
    // Quota or private mode: the theme still applies for this session.
  }
}

/** Saved mode preference, when the user has picked one. */
export function readModePreference(): DefaultMode | null {
  const raw = storage()?.getItem(THEME_MODE_KEY);
  return raw === "light" || raw === "dark" || raw === "system" ? raw : null;
}

export function writeModePreference(mode: DefaultMode): void {
  try {
    storage()?.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Preference is a convenience; ignore storage failures.
  }
}

/** The OS color scheme, resolved. */
export function systemColorMode(): ColorMode {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Resolves light/dark from the user preference, then the theme's default. */
export function resolveMode(theme: OrcaTheme): ColorMode {
  const preference = readModePreference() ?? theme.defaultMode;
  if (preference === "system") return systemColorMode();
  return preference;
}

/** The winning theme without touching the DOM: injected, then cached, then built-in. */
export function resolveStartupTheme(doc: Document = document): OrcaTheme {
  return newestTheme(readInjectedTheme(doc), readCachedTheme()) ?? DEFAULT_THEME;
}

/**
 * Applies a theme plus its resolved mode to the document root and updates the
 * module state that charts read. Returns the resolved mode.
 */
export function applyTheme(theme: OrcaTheme, mode?: ColorMode, doc: Document = document): ColorMode {
  const resolved = mode ?? resolveMode(theme);
  const vars = themeCssVars(theme, resolved);
  applyThemeVars(vars, resolved, doc.documentElement);
  activeTheme = theme;
  activeMode = resolved;
  activeVars = vars;
  writeCachedTheme(theme);
  return resolved;
}

/** Re-applies the active theme when the OS color scheme changes in "system" mode. */
export function watchSystemMode(onChange: (mode: ColorMode) => void): () => void {
  const query = window.matchMedia?.("(prefers-color-scheme: dark)");
  if (!query) return () => {};
  const listener = () => onChange(systemColorMode());
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/**
 * Polls the theme endpoint while the document is visible and reports newer
 * revisions. Uses `If-None-Match`; a 304 or an unchanged revision costs no work.
 * Only one poller may run per document — the host owns it, remotes never poll.
 */
export function startThemePolling(options: {
  endpoint?: string;
  intervalMs?: number;
  fetchImpl?: typeof fetch;
  onTheme: ThemeListener;
}): () => void {
  const endpoint = options.endpoint ?? "/orcaagents/theme";
  const interval = options.intervalMs ?? 5 * 60 * 1000;
  const doFetch = options.fetchImpl ?? window.fetch.bind(window);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let etag: string | null = null;

  const schedule = (delay: number) => {
    if (stopped) return;
    // Jitter keeps replicas from polling in lockstep after a deploy.
    timer = setTimeout(tick, delay + Math.random() * 5_000);
  };

  const tick = async () => {
    if (stopped) return;
    if (document.visibilityState === "visible") {
      try {
        const response = await doFetch(endpoint, {
          headers: etag ? { "If-None-Match": etag } : undefined,
          credentials: "include",
        });
        if (response.status === 200) {
          etag = response.headers.get("ETag") ?? etag;
          const next = parseTheme(await response.json());
          if (next) options.onTheme(next);
        } else if (response.status === 304 || response.status === 204) {
          etag = response.headers.get("ETag") ?? etag;
        }
      } catch {
        // Offline or unauthenticated: keep the current theme and retry later.
      }
    }
    schedule(interval);
  };

  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      if (timer) clearTimeout(timer);
      timer = setTimeout(tick, 0);
    }
  };
  const onFocus = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(tick, 0);
  };

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", onFocus);
  schedule(interval);

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", onFocus);
  };
}
