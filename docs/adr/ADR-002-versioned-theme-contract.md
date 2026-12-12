# ADR-002: Publish one versioned theme document that every Orca surface inherits

## Status

Accepted. Implemented in `@doublefin/orca-ui@1.9.0`. Host and remote adoption is gated by the `@doublefin/orca-ui` share floor in `@doublefin/orca-ui/federation` ([ADR-001](ADR-001-orca-platform-federation.md)).

## Date

2026-12-12

## Context

The fleet is one `orca-host` and twelve remotes. Every surface painted itself from constants compiled into the shared bundle: `LIGHT_TONES`, `LIGHT_SURFACE`, `orcaAntdLightTheme`, and a `SubAppHeader` gradient that was not in the palette at all. `UsersAccess`, `Chip`, `Banner` and `ExportMenu` read the same tables directly.

That had three costs:

- A brand, dark-mode or density change required a new orca-ui release plus a rebuild of all thirteen apps.
- Nothing could change at runtime. The host could not publish a corrected palette, or roll one back, without a deploy of every app.
- The same colour existed in three forms — a TS constant, an antd token, and a CSS literal inside a component — and the copies drifted.

A React-only theme does not solve the second half of the problem. `ConfigProvider` styles antd components only. Charts draw on canvas, `GlassCard` paints its own background, and `SubAppHeader` paints a gradient; none of them read antd tokens. Portals mount outside the React tree's DOM position. And React mounts after the HTML shell, so any theme applied in a component effect flashes the wrong palette on first paint.

## Decision

Make the theme a versioned document published by the backend, and make the document root the single transport.

1. **Brand-level contract.** `src/theme/model.ts` defines `schemaVersion: 1` with `revision`, `publishedOn`, `defaultMode`, `palettes.light`/`palettes.dark`, `typography`, `radiusPx` and `density`. Every palette colour is a six-digit hex. Library tokens — antd seeds, chart series, component geometry — are derived from this document and are never part of it, so antd can be upgraded without republishing a theme.
2. **Validate at the boundary.** `parseTheme` rejects the document when the schema version differs, a palette colour is not hex, a font list exceeds 200 characters or 8 entries, `baseSizePx` is outside 12–20, or `radiusPx` is outside 0–32. A rejected document falls through to the next source; the backend is untrusted input, not a build step.
3. **One compiler, one writer.** `themeCssVars(theme, mode)` is a pure function returning the complete `--orca-*` set. `applyThemeVars` is the only code that writes it, onto `document.documentElement`, together with `data-orca-color-mode` and `color-scheme`. Root-level writes are what let portaled overlays, toasts and every remote inherit without a provider of their own.
4. **Deterministic fallback chain.** Startup resolves the injected snapshot (`#orca-theme-snapshot`), then the `localStorage` cache, then `DEFAULT_THEME`, and the newest `publishedOn` wins. The built-in default reproduces the pre-theme chip palette and is dated `2026-01-01`, so a backend rollback published after it always takes effect.
5. **One root provider per document.** `OrcaThemeProvider` owns antd's `ConfigProvider`, the mode preference, the OS-scheme listener and the only theme poller. Federated remotes mount nothing: they inherit the antd context and the root variables from the host.
6. **Inline bootstrap for the first paint.** `src/theme/bootstrap.ts` is bundled by `scripts/build-theme-bootstrap.mjs` into a minified 5.7 KB IIFE (`dist/theme-bootstrap.js`, published as `@doublefin/orca-ui/theme-bootstrap`). The host inlines it in `<head>`; it resolves and applies the theme synchronously, then hands the document to React through `window.__ORCA_THEME__` so the provider does not re-parse or re-apply on mount. The file imports no React and antd and makes no request.
7. **Standalone entries mount `OrcaStandaloneRoot`.** It is `OrcaThemeProvider` with `theme={DEFAULT_THEME}` and `endpoint={null}`, so `bun run dev` renders the same contract as a host cold start without a backend.
8. **Derive, do not duplicate.** `orcaAntdTheme(theme, mode)` builds antd tokens plus the matching `algorithm`; `tonePalette(theme, mode)` derives chip tones; `toneColor`/`activeTonePalette` serve charts; `GlassCard`, `DashboardShell`, `PageHeader` and `SubAppHeader` read `--orca-*` variables. The old exports stay for one release, marked deprecated.

## Alternatives Considered

### Keep the compile-time palette and add a dark constant

- Pros: No runtime code, no endpoint, no cache; every value stays type-checked at build time.
- Cons: A colour change still needs a release and a rebuild of thirteen apps; the dark constant doubles the drift surface; density stays hardcoded.
- Rejected: The requirement is to change the theme without shipping app code.

### Publish a stylesheet and let the host `<link>` it

- Pros: The browser caches it; no JavaScript at startup; the standard way to ship a theme.
- Cons: A render-blocking request before first paint, a second cache to invalidate, and no way to switch light/dark without shipping both sheets and a class swap. It also cannot carry `typography` and `density` into antd's token layer.
- Rejected: The inline bootstrap gives the same first-paint guarantee with no extra round trip, and one document feeds both CSS and antd.

### Theme in React context only

- Pros: Idiomatic, no global state, no DOM writes; React re-renders on change.
- Cons: Context does not reach canvas charts, hand-written CSS, antd's portaled overlays or the HTML shell before React mounts. Each of those would keep its own copy.
- Rejected: The transport has to be the document root; context is layered on top for the mode and the current document.

### Let each sub-app mount its own `ConfigProvider`

- Pros: No coordination; each app can tune its own tokens.
- Cons: This is the drift the change exists to remove. Nested providers each emit their own antd token set, so precedence between host and remote is undefined, and a remote that polls multiplies the request rate by the number of mounted apps.
- Rejected: One root, one poller, one variable set.

### Keep the theme in `localStorage` only

- Pros: No backend work; instant on reload.
- Cons: The theme is a product decision, not a per-browser preference; it cannot be rolled out or rolled back; a new user gets the built-in palette until they set one.
- Rejected: The cache stays as a first-paint fallback, not as the source of truth.

## Consequences

- A theme change is a backend publish. Apps pick it up within one poll interval (5 minutes plus up to 5 seconds of jitter), or immediately on window focus and on tab visibility.
- The host must mount `OrcaThemeProvider` and inline `dist/theme-bootstrap.js` before adopting the release. A remote cannot mount a provider, so a host that skips this step serves remotes the fallback literals only.
- `@doublefin/orca-ui` is shared with `strictVersion: true`. A remote built against 1.9.0 fails at startup on a host below 1.9.0 instead of rendering an unthemed shell, so the host deploys first.
- `defaultMode: "system"` follows `prefers-color-scheme` until the user picks light or dark through `useOrcaTheme().setPreference`. The preference lives in `orca.theme.mode`.
- Every applied document is cached in `orca.theme.snapshot`; the cache has no expiry. Because `newestTheme` compares `publishedOn`, a rollback must carry a publication time later than the document it replaces.
- Adding a colour to the contract means bumping `schemaVersion` and updating the backend validator in `service/theme`; an unknown schema version is ignored client-side.
- `Chip`, `Banner`, `ExportMenu` and `UsersAccess` stay light-only until their migration lands, inside the one-release deprecation window for `LIGHT_TONES`, `DARK_TONES`, `LIGHT_SURFACE`, `DARK_SURFACE`, `FONT_STACK`, `MONO_FONT_STACK`, `SERIES_PALETTE`, `orcaAntdLightTheme` and `orcaAntdDarkTheme`.
- The theme module ships without automated tests, following the repository rule. Verification is the manual matrix in the guide plus CI.

## Verification (2026-12-12)

- `tsc --noEmit`, `eslint .`, `vitest run` (281 tests) and `bun run build` pass; `dist/theme-bootstrap.js` is produced at 5.7 KB and both CI jobs pass.
- Contrast of the derived tones was measured against the built-in palettes. `contrastOn` uses the 0.179 luminance crossover, so solid fills resolve to 4.4–8.6:1 in light and 5.7–8.1:1 in dark; `-strong` text on `-soft` tint resolves to 4.7–8.6:1. The previous 0.45 threshold and the mode-independent `solidFg` produced 1.19–3.16:1 in dark and 2.12:1 for warning.
- `orcaAntdTheme` switches `darkAlgorithm`/`defaultAlgorithm` with the mode, matching the dark preset the showcase already used. Without it, antd's derived fills, disabled text and spotlights stayed on light values in dark mode.
