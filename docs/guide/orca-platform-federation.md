# Orca platform federation guide

`@doublefin/orca-ui/federation` is the single source of truth for shared Module Federation versions and runtime strategy across `orca-host` and the Orca remotes.

Use it from `vite.config.ts`. The entry is Node-only: it never imports React components, MUI, or CSS. See [ADR-001](../adr/ADR-001-orca-platform-federation.md) for the decision and rejected alternatives.

## What the factory shares

`createOrcaFederationOptions()` returns a `@module-federation/vite` options object with:

- `shareStrategy: "loaded-first"`
- `singleton: true` on every shared package; `strictVersion: false` except for `@doublefin/orca-ui`
- Compatible ranges derived from the exact pins: `^19`, `^8`, `^6`, `^9`, `^5`. `@doublefin/orca-ui` uses the current major/minor line (for example, `^1.6.0` at `1.6.0`).

| Shared entry | Required range | Notes |
|---|---|---|
| `react`, `react/jsx-runtime`, `react/jsx-dev-runtime` | `^19` | Separate entries prevent duplicate JSX runtimes |
| `react-dom`, `react-dom/client` | `^19` | `react-dom/client` is shared explicitly |
| `react-router` | `^8` | v7 apps need an explicit override (see below) |
| `antd` | `^6` | Keeps orca-ui's antd components on the app's `ConfigProvider` when the app renders one |
| `@tanstack/react-query` | `^5` | |
| `@doublefin/orca-ui` | current major/minor line | Hard-required with `strictVersion: true`. A host below the line fails at startup |
| `@mui/material` | `^9` | Added only when the consumer has MUI installed |

Sharing `antd` does not create a theme. The app must render `ConfigProvider` to set theme values.

The factory does not share `@ant-design/icons`. Icons are tree-shaken per icon. No app uses `IconProvider` today. A separate icon copy does not receive `csp`, `iconPrefixCls`, or `layer` values from a shared `ConfigProvider`. Revisit the share decision if an app starts to use those settings.

Current exact pins live in `src/federation/versions.ts`:

```ts
export const ORCA_PLATFORM_VERSIONS = {
  react: "19.2.7",
  "react-dom": "19.2.7",
  "react-router": "8.5.1",
  antd: "6.7.3",
  "@mui/material": "9.6.0",
  "@tanstack/react-query": "5.102.8",
} as const;

export const ORCA_BUILD_TOOL_VERSIONS = {
  "@module-federation/vite": "1.23.10",
} as const;
```

These pins were verified on 2026-12-09 against the host lock and all twelve remote locks. React and React DOM are `19.2.7` everywhere; the fleet aligned on that exact version to prevent Module Federation #527. Router, MUI, antd, and Query are the highest locked host/remote versions. To change a fleet version, change it here and release `@doublefin/orca-ui`; do not edit each app.

A host on `@doublefin/orca-ui@0.5.0` must reach the `@doublefin/orca-ui` release that contains `@doublefin/orca-ui/federation`. That release requires `antd@6` and `@ant-design/icons@6`. The host keeps its MUI and Emotion packages because its own pages still use MUI. The `antd` share only takes effect when the host runs the release that shares it. Until then, remotes fall back to their own antd copy.

## Install and sync an app

The feature ships in the `@doublefin/orca-ui` release that contains the `./federation` export. Install that release and the pinned plugin:

```bash
# pnpm, npm, or bun: keep the versions exact
pnpm add @doublefin/orca-ui@<version>
pnpm add -D @module-federation/vite@1.23.10
```

Run these commands from the app root, not from a monorepo root. `orca-deps` reads `process.cwd()/package.json`.

```bash
# Rewrite declared platform versions to the exact pins
npx orca-deps sync

# Install so node_modules matches the rewritten package.json
pnpm install

# Fail on declaration or installed-version drift
npx orca-deps check
```

`sync` repairs the package.json it is run against:

- Platform packages in `dependencies` or `devDependencies` are rewritten to the exact pin.
- Missing `react`, `react-dom`, `react-router`, `@tanstack/react-query`, and `@doublefin/orca-ui` are added to `dependencies`.
- Missing `@module-federation/vite` is added to `devDependencies`.
- It skips `@doublefin/orca-ui` when run inside orca-ui itself.
- It does not add MUI, update `peerDependencies`, or remove `@emotion/*`.

`orca-deps check` now requires the core runtime packages and the MF plugin. A missing `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@doublefin/orca-ui`, or `@module-federation/vite` is reported as an error. MUI remains optional: it is checked only when the app declares it.

Gate the build so CI catches drift. Put the check in the build script instead of a `prebuild` hook: pre-script behavior differs between package managers.

```json
{
  "scripts": {
    "build": "orca-deps check && vite build"
  }
}
```

If CI calls `vite build` directly, add `orca-deps check` as its own CI step.

## Configure Vite

Replace the hand-written `shared` and `shareStrategy` block with the factory. Keep the app's `name`, `filename`, `exposes`, and `remotes` unchanged.

Host:

```ts
import { defineConfig } from "vite";
import { federation } from "@module-federation/vite";
import { createOrcaFederationOptions } from "@doublefin/orca-ui/federation";

export default defineConfig({
  plugins: [
    federation(
      createOrcaFederationOptions({
        name: "orca-host",
        remotes: {
          // keep the existing remote map
        },
      }),
    ),
  ],
});
```

Remote:

```ts
import { defineConfig } from "vite";
import { federation } from "@module-federation/vite";
import { createOrcaFederationOptions } from "@doublefin/orca-ui/federation";

export default defineConfig({
  plugins: [
    federation(
      createOrcaFederationOptions({
        name: "org-chart-planning",
        filename: "app.js",
        exposes: {
          // preserve the existing exposed modules verbatim
        },
      }),
    ),
  ],
});
```

Both host and remotes must use the factory. `loaded-first` reuses whichever singleton loads first; if one side keeps `strictVersion: true` or omits React subpaths, the fleet can still split React copies.

## Overrides

`sharedOverrides` merges into the default set. Set a key to `false` to remove it.

MUI-free app, or an app that should not share MUI even if installed:

```ts
createOrcaFederationOptions({
  name: "hiring-plan-opening-management",
  sharedOverrides: {
    "@mui/material": false,
  },
});
```

Legacy router app that cannot move to v8 yet:

```ts
createOrcaFederationOptions({
  name: "legacy-router-app",
  sharedOverrides: {
    "react-router": { singleton: false, requiredVersion: "^7.18.2" },
  },
});
```

No current app needs this: `org-chart-planning` is already on `react-router 8.5.1`.

The factory only adds `@mui/material` when the app can resolve it. Do not force MUI through an override in an app that has not installed it: Rollup fails with `failed to resolve import "@mui/material"`.

`orca-deps sync` still rewrites `react-router` to the canonical `8.5.1`. The v7 override above changes only the federation share; it does not keep v7 installed. For a temporary v7 exemption, pin `react-router` manually and skip `sync` for that package until the upgrade lands.

## Rollout order

`loaded-first` makes deployment order matter.

1. Release `@doublefin/orca-ui` with the canonical pins.
2. Upgrade `orca-host` to the `@doublefin/orca-ui` release that contains this factory. Add `antd@6` and `@ant-design/icons@6`. Keep MUI/Emotion. Deploy with the new factory and pins.
3. Deploy remotes one at a time. Each remote must run `orca-deps check` before build.
4. Keep host and remotes on the same React minor/patch. The runtime range is `^19`; the exact pin is what prevents drift.

MUI-based apps keep `@emotion/react` and `@emotion/styled`; the factory stopped sharing Emotion, it does not remove the packages.

## Verify a deployment

- `orca-deps check` exits `0` in the app.
- `vite build` exits `0`.
- In the browser, inspect `window.__FEDERATION__.__SHARE__` and confirm:
  - `react`, `react-dom`, `react-dom/client`, `react/jsx-runtime`, and `react/jsx-dev-runtime` are in the default share scope.
  - The share scope reports `loaded-first` and `strictVersion: false` for those entries.
  - `@emotion/react` and `@emotion/styled` are absent from the shared scope (orca-ui does not share them).
  - MUI appears only for apps that install and share it.
- Mount at least one remote from `orca-host` and confirm it renders with no Minified React Error #527.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Rollup failed to resolve import "@mui/material"` | The app has no MUI install, but a share/override asks for it | Remove the MUI share or install MUI; the factory auto-detects |
| `unable to resolve installed package.json from node_modules` | The package does not export `./package.json` | Update the package or add `"./package.json": "./package.json"` to its exports |
| `Version drift detected` | `package.json` or `node_modules` does not match the pins | Run `orca-deps sync`, reinstall, then `orca-deps check` |
| `not declared in dependencies or devDependencies` | A required core package or the MF plugin is missing | Run `orca-deps sync`, install, then `orca-deps check` |
| Version drift is only in `node_modules` | `sync` changed `package.json`, but install did not run | Run the install command for the app's package manager |
| Minified React Error #527 | Two React copies, or a missing React subpath share | Use the factory on host and remote; keep pins exact; deploy host first |
| Remote still loads a different React | Host deployed after the remote, or one side bypassed `loaded-first` | Deploy host first; remove local `shared` and `shareStrategy` overrides |
| MUI absent from the share scope | The app does not install MUI | Expected for MUI-free apps; install MUI only if the app imports it |
| `Cannot find module '../dist/federation.mjs'` | Running the CLI from an unbuilt source checkout | Run `bun run build` in orca-ui before using the CLI from source |
| `does not satisfy the requirement of ... @doublefin/orca-ui` | Host runs an orca-ui below the release floor | Deploy the host with the current `@doublefin/orca-ui` release line before the remotes |

## Current limits

- Host and remote migrations, CI drift gates, and retirement of `orca-subapps/sync-versions.mjs` are complete; `orca-ui/federation` is the only authority.
- The host must run the `@doublefin/orca-ui` release that contains this factory. The antd share needs the host on that release. The strict floor follows the package's major/minor line.
- The CLI has no automated tests. It is verified manually with `sync`, `check`, and a real Vite build.
- Version pins are code constants. A pin change requires releasing orca-ui, then syncing each app.
