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
3. **Compatible ranges at runtime.** `getOrcaSharedDeps()` derives `^major` (or `^0.minor` for 0.x) ranges from the exact pins, sets `singleton: true` and `strictVersion: false`, and `createOrcaFederationOptions()` always sets `shareStrategy: "loaded-first"`.
4. **React subpaths are shared explicitly.** `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom`, and `react-dom/client` are separate singleton entries. `react-dom/client` is included to avoid duplicate roots.
5. **Core shared set.** The factory shares React, React DOM, `react-router`, `@tanstack/react-query`, and `@doublefin/orca-ui` itself. `@mui/material` is added only when the consumer has it installed; MUI-free remotes must build without a phantom share.
6. **CLI enforcement.** `orca-deps sync` rewrites declared platform versions, adds missing core runtime packages, and adds the pinned MF plugin; `orca-deps check` compares declarations and installed versions, fails on missing core entries, and exits non-zero on drift. Apps run `orca-deps check` before `vite build`.
7. **orca-ui stays MUI-free.** The change does not re-add `@mui/material` or `@emotion/*` to orca-ui's peer dependencies. MUI remains a federated dependency only for apps that actually use it.

The first release of this entry keeps `@doublefin/orca-ui` at `1.5.0` in the working tree; release-please assigns the published version.

## Verification (2026-12-09)

Checked the host lock and all twelve remote locks before setting the pins:

- React and React DOM resolve to `19.2.7` in every host and remote app. The fleet aligned on that exact version to fix Module Federation Error #527; `19.2.8` is a separate upgrade that needs a new runtime check.
- `react-router` is `8.3.0` in the host and most remotes; `8.5.1` is the highest locked version and the host upgrades first.
- `@mui/material` ranges from `9.2.0` to `9.6.0`; `9.6.0` is the highest.
- `@tanstack/react-query` ranges from `5.101.0` to `5.102.8`; `5.102.8` is the highest locked consumer version.
- `@doublefin/orca-ui` is `0.5.0` in the host and `1.4.4` in the remotes; the host must upgrade to `1.5.0` before it can use the `./federation` export.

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
- The host must move from `@doublefin/orca-ui@0.5.0` to `1.5.0` before it can use the factory. `1.5.0` also requires `antd@6` and `@ant-design/icons@6`; the host keeps its MUI and Emotion dependencies because its own pages still use MUI.
- `orca-deps` runs against `process.cwd()`: commands must run from the app root, not a monorepo root.
- `orca-deps check` resolves `name/package.json`; packages that do not export `package.json` fail the check. `@doublefin/orca-ui` now exports it.
- `sync` rewrites declared platform packages, adds missing `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@doublefin/orca-ui`, and `@module-federation/vite`, and skips `@doublefin/orca-ui` when run inside orca-ui itself. It does not add MUI, update `peerDependencies`, or remove `@emotion/*`.
- MUI is auto-detected from the consumer install. An app that installs MUI gets the singleton; an app without MUI omits it. Forcing MUI through `sharedOverrides` in an app that has not installed it breaks the Rollup build.
- Apps that use MUI keep `@emotion/react` and `@emotion/styled`; the factory stops sharing Emotion, it does not remove the packages.
- The `@doublefin/orca-ui` shared entry uses the package version captured at build time (`^1` today). A release build must run before publishing.
- Until `orca-subapps` retires `sync-versions.mjs`, two version authorities exist. The approved migration removes that script and its root manifest; do not run both against the same app.
- Current pins are `react`/`react-dom` `19.2.7`, `react-router` `8.5.1`, `@mui/material` `9.6.0`, `@tanstack/react-query` `5.102.8`, `@doublefin/orca-ui` `1.5.0`, and `@module-federation/vite` `1.23.10`.
- Host/remote migration, the CI drift gate, and retirement of `orca-subapps/sync-versions.mjs` remain follow-up work.
