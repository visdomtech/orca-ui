# Orca theme guide

The theme is a versioned document published by the backend, compiled to `--orca-*` custom properties on `document.documentElement`. Every Orca surface — antd components, charts, the shell, hand-written layout — reads those properties, so one publish repaints the whole fleet without an app release.

See [ADR-002](https://github.com/visdomtech/orca-ui/blob/main/docs/adr/ADR-002-versioned-theme-contract.md) for the decision and rejected alternatives. The design rules and the default value of every token, written for coding agents, are in [DESIGN.md](../../DESIGN.md).

## Who mounts what

| Surface | Mounts | Notes |
|---|---|---|
| `orca-host` | `OrcaThemeProvider` once, around the router | Owns the only poller and the only antd `ConfigProvider` |
| Federated remote (`OrcaApp`) | Nothing | Inherits the antd context and the root variables from the host |
| Standalone entry (`main.tsx`) | `OrcaStandaloneRoot` | Built-in default, `endpoint={null}`, no network |

A remote that mounts its own provider adds a second poller and its own antd token set above the host's, and precedence between the two is undefined. Do not do it.

```tsx
// orca-host
<OrcaThemeProvider>
  <RouterProvider router={router} />
</OrcaThemeProvider>

// sub-app main.tsx (standalone dev only)
<OrcaStandaloneRoot>
  <OrcaApp />
</OrcaStandaloneRoot>
```

`OrcaThemeProvider` props: `theme?: OrcaTheme` to start from a specific document, and `endpoint?: string | null` (default `/orcaagents/theme`, `null` disables polling).

## The document

```json
{
  "schemaVersion": 1,
  "revision": "2026-12-12.1",
  "publishedOn": "2026-12-12T09:00:00Z",
  "defaultMode": "system",
  "palettes": {
    "light": {
      "brand": "#3554E3", "accent": "#8B6AD6", "canvas": "#F6F5F2",
      "surface": "#FFFFFF", "text": "#1B1A17", "textMuted": "#6B675F",
      "border": "#E9E6E0", "success": "#3E9A6E", "warning": "#E0A93B",
      "danger": "#D65C4F", "info": "#3554E3"
    },
    "dark": {
      "brand": "#8696F2", "accent": "#A58BE6", "canvas": "#141412",
      "surface": "#1C1B19", "text": "#EDEBE6", "textMuted": "#A39F96",
      "border": "#2E2C28", "success": "#56B98A", "warning": "#D9A441",
      "danger": "#E0705F", "info": "#8696F2"
    }
  },
  "typography": {
    "fontFamily": "\"Figtree\", system-ui, -apple-system, \"Segoe UI\", sans-serif",
    "monoFontFamily": "\"JetBrains Mono\", ui-monospace, Menlo, monospace",
    "baseSizePx": 14
  },
  "radiusPx": 6,
  "density": "comfortable"
}
```

Bounds enforced by `parseTheme` before anything is applied:

| Field | Rule |
|---|---|
| `schemaVersion` | Must equal `1`. A newer document is ignored, not partially applied |
| `revision`, `publishedOn` | Non-empty strings. `publishedOn` decides recency; an unparseable value loses to any dated document |
| `palettes.light`, `palettes.dark` | All eleven fields present, each a six-digit hex (`#RRGGBB`) |
| `typography.fontFamily`, `monoFontFamily` | 1–200 characters, at most 8 comma-separated entries, letters/digits/underscores/spaces/quotes/commas/hyphens only |
| `typography.baseSizePx` | 12–20 |
| `radiusPx` | 0–32 |
| `density` | `comfortable` or `compact` |
| `defaultMode` | `light`, `dark` or `system` |

Unknown extra fields survive validation, so a newer publisher can add fields a 1.9 client ignores.

## Tokens

Everything below is written on `document.documentElement`. Read them with `var(--orca-…)`; never copy a literal.

| Group | Variables |
|---|---|
| Brand | `--orca-color-brand`, `-brand-hover`, `-brand-active`, `-brand-soft`, `-brand-contrast` |
| Accent | `--orca-color-accent`, `-accent-soft` |
| Surfaces and ink | `--orca-color-canvas`, `-surface`, `-surface-raised`, `-text`, `-text-muted`, `-border`, `-border-strong`, `-focus-ring` |
| Shadow | `--orca-shadow-overlay` |
| Status tones | `--orca-color-success`, `-warning`, `-danger`, `-info`, each with `-soft`, `-strong`, `-contrast`; `-danger-hover` and `-danger-active` for the solid danger button |
| Type | `--orca-font-family`, `--orca-font-mono`, `--orca-font-size` |
| Radius | `--orca-radius`, `--orca-radius-sm` (`radius − 2`), `--orca-radius-lg` (`radius + 4`) |
| Density | see the table below |

For a status tone: `-soft` is the tint background, `-strong` the text colour on that tint, `-contrast` the ink to use on a solid fill. `-strong` and `-contrast` are chosen for contrast, so use them instead of assuming white. The `-hover` and `-active` fills of the brand and danger move away from their `-contrast` colour, so a button label stays readable when hovered and pressed.

| Token | `comfortable` | `compact` |
|---|---|---|
| `--orca-control-height` / `-sm` / `-lg` | 32 / 26 / 40 | 28 / 24 / 36 |
| `--orca-row-height` | 44 | 36 |
| `--orca-card-padding` | 20 | 14 |
| `--orca-form-gap` | 16 | 10 |
| `--orca-toolbar-gap` | 8 | 6 |
| `--orca-container-padding` | 24 | 16 |
| `--orca-overlay-padding` | 20 | 14 |
| `--orca-space-1` … `-4` | 4 / 8 / 12 / 16 | 2 / 6 / 8 / 12 |

[DESIGN.md](../../DESIGN.md)'s token block is generated from `src/theme` by `bun run design:generate`, so it always lists the built-in default values.

`checkThemeReadability(theme)` returns the WCAG AA contrast problems of a draft theme as `{ warnings, unchecked }`. Each warning is a text and fill pair under 4.5:1, with the colour roles (the `--orca-color-*` suffixes), their hex values, the ratio rounded down, and the components that use it; the component names are for display and can change in a minor release. `unchecked` lists the colour modes it skipped because a colour is missing or not `#RRGGBB` yet, so an empty `warnings` list only means the *checked* modes pass. One half-typed field makes its whole mode unchecked, so while an admin types, a page should keep that mode's last result on screen, marked as out of date, rather than let its warnings flicker. It takes a partial draft (a field cleared to `null` counts as not filled in) and never throws. The sysadmin Theme page can show the result before publish. It is advice and never blocks a publish.

Structural sizes — sidebar widths, grids, breakpoints, viewport units — stay in CSS. Density describes control and spacing rhythm, not layout.

## Color mode

The resolved mode is the `data-orca-color-mode` attribute (`"light"` or `"dark"`) on `<html>`, and `color-scheme` is set alongside it so native scrollbars, date pickers and autofill follow.

```tsx
const { mode, preference, setPreference } = useOrcaTheme();

setPreference("dark"); // "light" | "dark" | "system"
```

`preference` is the user's choice from `orca.theme.mode`; unset falls back to the document's `defaultMode`. `"system"` tracks `prefers-color-scheme` live. `useOrcaTheme` throws outside a root, which is deliberate: a remote must not pretend to own the mode.

For CSS that cannot use a variable:

```css
[data-orca-color-mode="dark"] .chart-legend {
  border-color: var(--orca-color-border);
}
```

## Style a component

Always pass the built-in default value as the fallback; [DESIGN.md](../../DESIGN.md) lists them. The variable set only exists once a root has applied it; a component that renders before that — a standalone `main.tsx` on its first frame, a host that has not adopted the release — must still look right.

```tsx
<div
  style={{
    padding: "var(--orca-card-padding, 20px)",
    borderRadius: "var(--orca-radius-lg, 10px)",
    background: "var(--orca-color-surface, #FFFFFF)",
    color: "var(--orca-color-text, #1B1A17)",
  }}
/>
```

Rules:

- Chrome reads `--orca-*`. Data colours (a series, a heatmap bucket defined by the caller) stay explicit.
- Never import `LIGHT_TONES`, `DARK_TONES`, `LIGHT_SURFACE`, `DARK_SURFACE`, `CHIP_PALETTE`, `FONT_STACK`, `MONO_FONT_STACK`, `orcaAntdLightTheme` or `orcaAntdDarkTheme` in new code; they are frozen built-in values that ignore the published theme.
- Never call antd `ConfigProvider` or set `cssVar` in a component. Root ownership belongs to the providers above.

## Charts

```tsx
import { tonePalette, useOrcaTheme } from "@doublefin/orca-ui";

const { theme, mode } = useOrcaTheme();
const stroke = tonePalette(theme, mode).success.dot;
```

Read the palette while rendering, from the context. `activeTonePalette()` and orca-ui's internal `toneColor` read module state that `applyTheme` updates in an effect after the render, so a render caused by a theme or mode change sees the previous colours. Never compute tone colours at module scope or in a `useMemo` that leaves out `theme` and `mode`.

This works in a remote because `@doublefin/orca-ui` is shared as a singleton ([ADR-001](https://github.com/visdomtech/orca-ui/blob/main/docs/adr/ADR-001-orca-platform-federation.md)), so the remote's `useOrcaTheme` reads the host's provider.

## Build and inline the bootstrap

`bun run build` ends with `scripts/build-theme-bootstrap.mjs`, which bundles `src/theme/bootstrap.ts` into `dist/theme-bootstrap.js` — a minified IIFE of about 5.7 KB, published as `@doublefin/orca-ui/theme-bootstrap`.

The host puts it in `<head>`, before any application asset. When the shell also emits the document the backend filled, keep that snapshot beside the bootstrap; without one, the first paint uses the cached document or the built-in default.

```html
<script type="application/json" id="orca-theme-snapshot">{…theme document…}</script>
<script>/* contents of dist/theme-bootstrap.js */</script>
```

The bootstrap resolves the document (injected → cached → built-in, newest `publishedOn` wins), writes every variable, and stores the result on `window.__ORCA_THEME__`. React reads that global instead of resolving again, so there is no second pass and no flash.

Do not import the bootstrap from application code. It must stay free of React, antd and network calls so it finishes synchronously.

## Backend endpoint

The poller calls `GET /orcaagents/theme` (or the provider's `endpoint`) with `credentials: "include"`, sending `If-None-Match` when it has seen an `ETag`.

| Response | Behaviour |
|---|---|
| `200` with a valid document | Applied only if its `publishedOn` is newer than the current one |
| `200` with an invalid document | Ignored; the current theme stays |
| `304` / `204` | No change; `ETag` refreshed if present |
| `401`, `403`, network error | Swallowed; the current theme stays and the poll retries |

The poll runs every 5 minutes with up to 5 seconds of jitter, skips while the tab is hidden, and fires immediately on window focus and on tab visibility.

## Rollout order

The `@doublefin/orca-ui` share is `strictVersion: true`, so order matters.

1. Publish the theme document; confirm it passes the bounds above.
2. Release orca-ui `1.9.0` (provider, tokens, bootstrap entry).
3. Upgrade and deploy `orca-host`: mount `OrcaThemeProvider` and inline `dist/theme-bootstrap.js`, plus the snapshot if the shell emits one.
4. Deploy remotes. Until step 3 lands, a `1.9.0` remote fails at startup against a `1.8.x` host, by design.
5. Confirm a theme publish reaches a mounted remote without an app deploy.

## Verify a deployment

- `<html>` carries `data-orca-color-mode` and a `color-scheme`, and `--orca-color-brand` resolves to the published value.
- `localStorage["orca.theme.snapshot"]` holds the document that is in force, with the expected `revision` and `publishedOn`.
- Switching the OS theme flips the attribute within a frame when `preference` is `"system"`.
- Publishing a document with a newer `publishedOn` repaints within one poll interval, or on focus.
- A remote mounted from the host shows the host's brand, not the built-in `#3554E3`.
- `bun run build` emits `dist/theme-bootstrap.js`; the host serves it inlined, not as a separate request.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Header band is transparent, cards have no padding | No root has applied variables, so `var()` fell back | Inline the bootstrap in the host shell, or mount `OrcaThemeProvider` / `OrcaStandaloneRoot` |
| Theme never changes | Endpoint unreachable, unauthenticated, or returning an older `publishedOn` | Check the response and the document's `publishedOn`; republish with a later time |
| A published document is ignored | It failed validation — bad hex, font list, `baseSizePx` or `radiusPx` bound | Compare against the bounds table; the client keeps the previous theme |
| Colours stick to the built-in palette | Cache holds a document newer than the injected one | Clear `orca.theme.snapshot`; a rollback must carry a later `publishedOn` |
| `useOrcaTheme must be used inside OrcaThemeProvider or OrcaStandaloneRoot` | Component rendered outside the root: a test or story without a wrapper, a separate `createRoot`, or a remote whose orca-ui is not the host's singleton | Tests and stories: wrap in `OrcaStandaloneRoot`. Remotes: use `createOrcaFederationOptions()` and render inside the host's tree; never mount a root in `OrcaApp` |
| Dark mode still shows light antd controls | A remote mounted its own `ConfigProvider` without the algorithm | Remove the nested provider |
| Solid button hover, checked switch or checkable tag, dark menu selection or primary tour buttons keep antd's colours | The app sets `ConfigProvider`'s `prefixCls`; orca-ui's stylesheet names antd's default `ant` classes | Keep the default prefix |
| Remote fails at startup with a `@doublefin/orca-ui` version error | Host is below the release floor | Deploy the host on `1.9.0` first |
| Theme changes but charts keep old colours | The chart reads `activeTonePalette()` (or is one of orca-ui's tone charts), which lags one change; or orca-ui is not a singleton in that app | Read `tonePalette(theme, mode)` with `useOrcaTheme()` while rendering; use `createOrcaFederationOptions()` so the share is shared |

## Current limits

- The cache has no expiry. `newestTheme` compares `publishedOn`, so a rollback is only visible if the replacement document is published later than the one it replaces.
- Several components don't follow the theme yet; [DESIGN.md](../../DESIGN.md) lists them under Components → Known gaps.
- `activeTonePalette()` and the internal `toneColor()` read module state, which lags one theme or mode change and is correct only under the singleton share.
- Density and typography only reach the tokens listed above and the components that consume them; layout CSS is untouched.
- In DESIGN.md's generated tokens only `body-md`, `body-strong` and `label-md` take their size from `baseSizePx`; the other type sizes are fixed values.
- A host that skips the bootstrap still works, but the first paint uses the fallback literals until the provider's effect runs.
- CI runs only the tests in `bun run design:check`: DESIGN.md, its generator, the readability check and `src/theme/css.ts`. Other theme tests, such as `src/antdTheme.test.tsx`, run only with `bun run test`.
- `dist/theme-bootstrap.js` is a raw JavaScript export with no type declarations.
