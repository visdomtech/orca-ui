/**
 * Inline bootstrap entry. The host build bundles this file into one synchronous
 * script that the SPA shell places in <head>, before any application asset. It
 * resolves the winning theme (injected snapshot, then cached snapshot, then the
 * built-in default) and writes every CSS variable before the first paint, so a
 * theme change or a rollback never flashes the wrong colors.
 *
 * Keep this file free of React, antd, and network calls: it must stay small and
 * must finish synchronously.
 */

import { applyTheme, resolveStartupTheme } from "./runtime";
const theme = resolveStartupTheme();
applyTheme(theme);
window.__ORCA_THEME__ = theme;
