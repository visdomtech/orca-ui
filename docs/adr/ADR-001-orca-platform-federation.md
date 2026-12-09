# ADR-001: Reuse `@doublefin/orca-ui` as the Module Federation platform authority

## Status

Accepted. Implemented as the orca-ui Phase 1 platform-authority change; host and remote migrations are still pending.

## Date

2026-12-09

## Context

Orca is a Module Federation fleet: one `orca-host` and twelve remote apps, including `people-analytics-platform`, `employee-onboarding-agent`, `employee-offboarding-agent-0702`, `hiring-plan-opening-management`, and `org-chart-planning`. Every app already depends on `@doublefin/orca-ui`.

The fleet had no single owner for federation versions:

- Shared dependency versions and `strictVersion` flags drifted between apps.
- Some apps shared React without `react/jsx-runtime` or `react-dom/client`, which can produce Minified React Error #527 when two React copies load.
- `strictVersion: true` in remotes made version mismatch a startup failure instead of a negotiated reuse.
- `@emotion/react` and `@emotion/styled` remained in some configs after MUI stopped being an orca-ui dependency.
- `orca-subapps` has a `sync-versions.mjs` script for its sub-apps, but it does not cover `orca-host` and patches Vite configs textually.

Creating another package would add a second thing to publish, version, and install. Because every app already installs `@doublefin/orca-ui`, a Node-only subpath on that package can own the platform configuration without adding a dependency.

## Decision

Add `@doublefin/orca-ui/federation` as a Node-only entry point and make it the platform authority.

1. **Node-only isolation.** `src/federation/` must not import the UI barrel, React, MUI, or CSS. It runs inside `vite.config.ts` before Vite plugins initialize. The UI bundle remains ESM; the federation entry ships both ESM and CommonJS so either config style can load it.
2. **Canonical version manifest.** `src/federation/versions.ts` exports `ORCA_PLATFORM_VERSIONS` and `ORCA_BUILD_TOOL_VERSIONS`. Apps pin these exact versions in `package.json`.
3. **Compatible ranges at runtime.** `getOrcaSharedDeps()` derives `^major` (or `^0.minor` for 0.x) ranges from the exact pins, sets `singleton: true`, and `createOrcaFederationOptions()` always sets `shareStrategy: "loaded-first"`. `strictVersion` stays `false` so rolling deploys reuse the singleton that loaded first. `@doublefin/orca-ui` is the exception: its share hard-requires the current major/minor release line with `strictVersion: true`. A host below that line fails at startup instead of serving remotes an older component set.
4. **React subpaths are shared explicitly.** `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom`, and `react-dom/client` are separate singleton entries. `react-dom/client` is included to avoid duplicate roots.
5. **Core shared set.** The factory shares React, React DOM, `react-router`, `antd`, `@tanstack/react-query`, and `@doublefin/orca-ui` itself. `antd` is shared because orca-ui renders antd components. When the app renders `ConfigProvider`, one instance keeps those components on the same provider. Sharing `antd` does not create a theme by itself. `@mui/material` is added only when the consumer has it installed; MUI-free remotes must build without a phantom share.
6. **`@ant-design/icons` stays unshared.** Icons are tree-shaken per icon. No app uses `IconProvider` today. A separate icon copy does not receive `csp`, `iconPrefixCls`, or `layer` values from a shared `ConfigProvider`. Revisit the share decision if an app starts to use those settings.
7. **CLI enforcement.** `orca-deps sync` rewrites declared platform versions, adds missing core runtime packages, and adds the pinned MF plugin; `orca-deps check` compares declarations and installed versions, fails on missing core entries, and exits non-zero on drift. Apps run `orca-deps check` before `vite build`.
8. **orca-ui stays MUI-free.** The change does not re-add `@mui/material` or `@emotion/*` to orca-ui's peer dependencies. MUI remains a federated dependency only for apps that actually use it.

The published release is `@doublefin/orca-ui@1.6.0`; release-please assigned the minor version after the federation factory merged.

## Verification (2026-12-09)

Checked the host lock and all twelve remote locks before setting the pins:

- React and React DOM resolve to `19.2.7` in every host and remote app. The fleet aligned on that exact version to fix Module Federation Error #527; `19.2.8` is a separate upgrade that needs a new runtime check.
- `react-router` is `8.3.0` in the host and most remotes; `8.5.1` is the highest locked version and the host upgrades first.
- `@mui/material` ranges from `9.2.0` to `9.6.0`; `9.6.0` is the highest.
- `antd` is `6.7.3` in the host manifest and `6.7.1`–`6.7.2` in the remotes; `6.7.3` is the highest and the newest 6.x published.
- `@tanstack/react-query` ranges from `5.101.0` to `5.102.8`; `5.102.8` is the highest locked consumer version.
- `@doublefin/orca-ui` is `1.6.0` in the host and in all twelve remotes. At `1.6.0`, the factory hard-requires `^1.6.0`. The floor follows the package's major/minor line.

## Alternatives Considered

### Publish a separate `@doublefin/orca-federation` package

- Pros: Clean ownership boundary; no UI package coupling.
- Cons: A new package to version, publish, install, and keep in sync; every consumer already has orca-ui.
- Rejected: Reuses an existing dependency instead of adding platform surface area.

### Keep per-app hand-written `shared` maps

- Pros: No new code; each app can tune its own config.
- Cons: This is the current source of drift, missed React subpaths, and `strictVersion` mismatches.
- Rejected: The failures are fleet-wide, so the fix must be fleet-wide.

### Extend `orca-subapps/sync-versions.mjs` only

- Pros: Existing tooling and root version manifest; smaller initial diff.
- Cons: It covers only the subapps repo, not `orca-host`; it patches `vite.config.ts` with regexes; it has no installed-version check.
- Rejected: It cannot act as a host-and-remote-wide authority.

### Re-add MUI and Emotion as orca-ui peers to match old configs

- Pros: Existing `shared` entries keep resolving without changes.
- Cons: orca-ui no longer imports MUI; PR #37 removed those peers deliberately; MUI-free remotes would be forced to install unused packages.
- Rejected: MUI is a consumer concern, not an orca-ui dependency.

## Consequences

- Apps must install the pinned versions, run `orca-deps sync`, and gate builds with `orca-deps check`.
- `loaded-first` means the first loaded copy wins. `orca-host` must deploy with the canonical versions before remotes switch over.
- The host runs `@doublefin/orca-ui@1.6.0`. At `1.6.0`, the factory hard-requires `^1.6.0`. The `1.6.0` package also requires `antd@6` and `@ant-design/icons@6`. The host keeps its MUI and Emotion dependencies because its own pages still use MUI.
- `orca-deps` runs against `process.cwd()`: commands must run from the app root, not a monorepo root.
- `orca-deps check` resolves `name/package.json`; packages that do not export `package.json` fail the check. `@doublefin/orca-ui` now exports it.
- `sync` rewrites declared platform packages, adds missing `react`, `react-dom`, `react-router`, `antd`, `@tanstack/react-query`, `@doublefin/orca-ui`, and `@module-federation/vite`, and skips `@doublefin/orca-ui` when run inside orca-ui itself. It does not add MUI, update `peerDependencies`, or remove `@emotion/*`.
- MUI is auto-detected from the consumer install. An app that installs MUI gets the singleton; an app without MUI omits it. Forcing MUI through `sharedOverrides` in an app that has not installed it breaks the Rollup build.
- Apps that use MUI keep `@emotion/react` and `@emotion/styled`; the factory stops sharing Emotion, it does not remove the packages.
- The `@doublefin/orca-ui` shared entry hard-requires the current release line with `strictVersion: true`. The floor follows the package's major/minor version. Release-please moves the floor with the package version. A release build must run before publishing.
- The `antd` share only has an effect when the host runs a release that also shares it. A host on `1.6.0` does not share antd. The host app bundles antd as a dependency, so remotes fall back to their own copy until the host upgrades.
- `orca-subapps` no longer has `sync-versions.mjs` or a root version manifest; `orca-ui/federation` is the only version authority.
- Current pins are `react`/`react-dom` `19.2.7`, `react-router` `8.5.1`, `antd` `6.7.3`, `@mui/material` `9.6.0`, `@tanstack/react-query` `5.102.8`, `@doublefin/orca-ui` `1.6.0`, and `@module-federation/vite` `1.23.10`.
- Host and remote migration, the CI drift gate, and retirement of `orca-subapps/sync-versions.mjs` are complete.
