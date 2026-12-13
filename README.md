# @doublefin/orca-ui

Shared React component kit for Orca host pages and federated sub-apps. Components are
antd v6 based and read the semantic `--orca-*` variables that the published theme writes
on `document.documentElement`. Some components don't follow the theme yet; DESIGN.md
lists them under Components → Known gaps.

## Theme contract

The backend publishes one theme document (colours, typography, radius, density) and the
host injects it into the HTML shell before first paint. The kit exposes:

| Export | Use |
|---|---|
| `OrcaThemeProvider` | The one antd root for the host. Reads the injected snapshot, polls the theme endpoint, applies mode and density. |
| `OrcaStandaloneRoot` | Wraps a standalone entry point (`main.tsx`) in the built-in default theme with polling disabled. |
| `parseTheme`, `parseThemeJSON`, `newestTheme`, `DEFAULT_THEME` | Contract types, validation and built-in defaults. |
| `themeCssVars`, `applyThemeVars`, `DENSITY_SCALE` | Variable derivation and the single DOM writer. |
| `tonePalette`, `activeTonePalette` | Tone colours for charts and custom renderers. In React, call `tonePalette(theme, mode)` with `useOrcaTheme()` while rendering; `activeTonePalette()` lags one theme or mode change. |

Rules:

- A **federated remote** (`OrcaApp`) mounts **no** theme provider. It inherits the host's
  variables, antd config and color mode through the document root.
- A **standalone** sub-app mounts `OrcaStandaloneRoot` in its `main.tsx` only.
- Never call antd `ConfigProvider` or set `cssVar` directly. Root ownership belongs to the
  two providers above.
- Style chrome with `var(--orca-*)` tokens (`--orca-color-*`, `--orca-radius*`,
  `--orca-control-height*`, `--orca-row-height`, `--orca-card-padding`, `--orca-space-*`).
  Keep data colours static and explicit.
- `src/theme/bootstrap.ts` is bundled to `dist/theme-bootstrap.js` by
  `scripts/build-theme-bootstrap.mjs`; the host inlines it into the HTML shell. Do not
  import it from application code.

Deprecated exports (`orcaAntdLightTheme`, `orcaAntdDarkTheme`, `LIGHT_TONES`, `DARK_TONES`,
`FONT_STACK`, `MONO_FONT_STACK`) remain for one release so existing
call sites keep compiling.

The token list, document bounds, backend contract and rollout order are in the
[theme guide](docs/guide/orca-theme.md); the decision is [ADR-002](docs/adr/ADR-002-versioned-theme-contract.md).

## DESIGN.md

[DESIGN.md](DESIGN.md) describes the design system to coding agents in the
[DESIGN.md format](https://github.com/google-labs-code/design.md): the default theme's
tokens (named after the `--orca-*` variables), plus the rules for layout, components,
copy and what not to do. It ships in the package, so any app can point its agent at
`node_modules/@doublefin/orca-ui/DESIGN.md`.

`bun run design:check` lints it and checks that its colours, fonts, radii, spacing,
modal widths and the button and table colours the antd theme sets still match the code,
that the values its prose repeats match its tokens, and that every `var(--orca-…, fallback)`
in DESIGN.md, the theme guide and `src` falls back to the built-in default; CI runs it. When you change the built-in theme, the density scale or a component's
look, update DESIGN.md in the same PR. The type scale, motion and the other component
tokens have no single source in code, so the check can't see them: keep them in step
by hand. Token names are part of the published package, so renaming or removing one
is a breaking change.

## Development

```bash
bun run lint
bun run typecheck
bun run build
bun run test
```
