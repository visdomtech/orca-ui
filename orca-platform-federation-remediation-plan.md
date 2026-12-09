# Orca Platform Federation — Findings Remediation Plan

**Status:** Implemented — orca-ui released as 1.6.0; host and remotes migrated
**Prepared:** 2026-12-09
**Scope:** `orca-ui` (PR #39), `orcaagents` host, `orca-subapps` remotes
**Source:** PR #39 review findings, plus the host/remote audit performed after the review

## Executive summary

The Phase 1 factory is sound, but the canonical pins and the migration story are not. The host and the 12 remotes do not sit on one version set, the React pin is one patch too high, and `@doublefin/orca-ui` itself is at three different major lines across the platform. This plan corrects the authority in `orca-ui`, then migrates the host first and the remotes second.

Two decisions drive the plan:

1. **React stays at `19.2.7`.** Every lockfile, including the host, resolves `19.2.7`. The fleet moved to that exact version to fix Module Federation Error #527. `19.2.8` is a separate upgrade that needs a fresh runtime test.
2. **`@doublefin/orca-ui/federation` remains the only authority.** The `orca-subapps` root manifest and `sync-versions.mjs` are retired, not kept as a second source.

## Findings and resolution

| ID | Finding | Resolution |
|---|---|---|
| F1 | Canonical pins are wrong or unverified: React `19.2.8`, query `5.101.0`, MUI `9.5.0` do not match the host or the locks. | Correct the manifest to the verified pins below; update the ADR and guide. |
| F2 | Two version authorities exist: `orca-subapps/package.json` + `sync-versions.mjs`. | Delete both root files; each app uses `orca-deps`. |
| F3 | `orca-deps check` skips undeclared packages, so a missing React passes. | Require core runtime packages and the MF plugin; fail with a list of missing entries. Make `sync` add the missing core packages. |
| F4 | The CLI has no automated coverage. | Accept this risk for now. Do not add test files; use the manual smoke matrix in this plan. Revisit only if the CLI grows. |
| F5 | Host `@doublefin/orca-ui@0.5.0` cannot use the `1.6.0` factory. Remotes declare `^1.4.4`; installed copies are older. | Upgrade the host to `1.6.0` and add its `antd@6` peers; migrate all remotes to `1.6.0`; reinstall locks. Host goes first. |
| F6 | MF Vite `1.23.10` is used only by `orca-ui`; no host/remote lock uses it. | Canary the host plus one remote. Fall back to `1.21.1` only if the build or runtime fails. |
| F7 | Plan and docs are stale: 12 remotes, not 13; `org-chart` already on router `8.5.1`; package `0.5.1` is wrong; React `19.2.8` is wrong; blanket Emotion removal is wrong. | Rewrite the affected ADR/guide sections and remove the stale v7 task. |
| F8 | The posted PR #39 review says React `19.2.8` and router `8.5.1` match the fleet. That is only true for stale installs and two remotes. | Post a corrected W1 follow-up on PR #39 after the pin commit; request re-review if the approval is dismissed. |
| F9 | Emotion removal can break MUI. The host and two remotes import MUI. | Keep `@emotion/*` in MUI apps. Remove it only from apps with no MUI imports. No CLI auto-removal. |
| F10 | Several remotes have stale `node_modules` that disagree with their locks. | After `sync`, run `bun install` and `orca-deps check` in every app. CI uses frozen locks. |

## Verified pin set

| Package | Current manifest | Recommended pin | Reason |
|---|---|---|---|
| `react` / `react-dom` | `19.2.8` | `19.2.7` | Every lock says `19.2.7`; deliberate #527 fix. |
| `react-router` | `8.5.1` | `8.5.1` | Highest locked; host must upgrade from `8.3.0`. |
| `@mui/material` | `9.5.0` | `9.6.0` | Highest locked; host/2 remotes upgrade. |
| `@tanstack/react-query` | `5.101.0` | `5.102.8` | Highest locked remote; `5.104.5` is orca-ui dev only. |
| `@doublefin/orca-ui` | package `1.6.0` | `1.6.0` | Published; host must move from `0.5.0`. |
| `@module-federation/vite` | `1.23.10` | `1.23.10` | Factory is built and tested against it; host Vite 6 is supported. |

**Rejected alternatives**

- **React `19.2.8`:** No lockfile uses it; only stale installs. It risks reintroducing #527. A future React upgrade needs a canary.
- **Query `5.104.5`:** Only `orca-ui`'s dev install uses it; deployed remotes max out at `5.102.8`.
- **MUI `9.2.0` or `9.5.0`:** Would leave the fleet split; `9.6.0` is the highest tested MUI 9 patch.
- **MF `1.21.1`:** Highest remote version, but the factory's `loaded-first` path is tested at `1.23.10`. Keep as fallback only.
- **Keeping `sync-versions.mjs`:** Preserves two authorities and the stale root pins.
- **Host staying on `orca-ui 0.5.0`:** The `./federation` export does not exist there, so Phase 2 cannot start.

## Phase 1 — `orca-ui` PR #39 (before merge)

### 1.1 Correct the manifest

File: `src/federation/versions.ts`

Set:

```ts
export const ORCA_PLATFORM_VERSIONS = {
  react: "19.2.7",
  "react-dom": "19.2.7",
  "react-router": "8.5.1",
  "@mui/material": "9.6.0",
  "@tanstack/react-query": "5.102.8",
} as const;

export const ORCA_BUILD_TOOL_VERSIONS = {
  "@module-federation/vite": "1.23.10",
} as const;
```

Update the comment to record the 2026-12-09 verification: all 13 host/remote lockfiles agree on React `19.2.7`; `19.2.8` requires a separate #527 test.

### 1.2 Make the CLI strict

File: `scripts/orca-deps.mjs`; export `ORCA_UI_VERSION` from `src/federation/index.ts`.

- Required runtime set: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@doublefin/orca-ui`.
- Required build tool: `@module-federation/vite`.
- Optional: `@mui/material` only when declared.
- `check` fails when any required package is undeclared, and lists each missing name. It still verifies exact declarations and installed versions for declared packages.
- `sync` writes the exact pin for every declared platform package. It adds missing required runtime packages to `dependencies`, and the missing MF plugin to `devDependencies`. It skips adding `@doublefin/orca-ui` when the current package is itself.
- `sync` does not add MUI, does not remove Emotion, and does not touch unrelated dependencies.
- `@doublefin/orca-ui` is compared against `ORCA_UI_VERSION` (currently `1.6.0`), not against a hardcoded string.

This closes F3 and makes the orca-ui line enforceable.

### 1.3 Update the docs

Files: `docs/adr/ADR-001-orca-platform-federation.md`, `docs/guide/orca-platform-federation.md`.

- Correct the pin table and the verification note.
- State React `19.2.7`, not `19.2.8`.
- State that the host must reach `@doublefin/orca-ui@1.6.0` and add `antd@6` / `@ant-design/icons@6` before it can use the factory.
- State that the host and MUI remotes keep `@emotion/*`; it is only a removed federation share.
- State 12 remotes and remove the stale `org-chart` v7 task; it is already on `8.5.1`.
- State the new `check` behavior: missing core entries fail.
- State the MF `1.23.10` canary requirement.

### 1.4 Verification

- `bun run typecheck`
- `bun run build`
- `bun run lint` — 0 errors, same 8 pre-existing `react-refresh` warnings
- Temp consumer: `check` before sync fails on missing core; `sync` adds the core packages; `check` after install passes
- Temp consumer without MUI: no MUI share added
- Temp consumer with MUI: MUI `9.6.0` share added
- Vite smoke builds with and without MUI
- `npm pack --dry-run` includes `dist/federation.*` and `scripts/orca-deps.mjs`

No new test files. No Vitest run, per the repo policy.

### 1.5 Commit and PR handling

- Commit 1: `fix(federation): align canonical pins with host and fleet`
- Commit 2: `feat(federation): require core dependencies in orca-deps check`
- Commit 3: `docs(federation): record host and fleet verification`
- Push to `orca-platform-federation`; let CI run.
- Post a corrected W1 comment on PR #39 with the host/lock evidence. If the push dismisses the existing approval, request a fresh review.
- No version bump while PR #39 is open. If it merges first, ship these changes as `1.5.1` in a new PR.

## Phase 2 — host migration (`orcaagents`)

**Repo:** `/Users/jiangzhaohua/codes/visdomtech/orcaagents`
**App:** `frontend/orca`

### 2.1 Dependencies

- `@doublefin/orca-ui`: `1.6.0`
- Add `antd@6` and `@ant-design/icons@6`
- `react` / `react-dom`: `19.2.7`
- `react-router`: `8.5.1`
- `@mui/material`: `9.6.0`
- `@tanstack/react-query`: `5.102.8`
- `@module-federation/vite`: `1.23.10`
- Keep `@emotion/react` and `@emotion/styled`; the host still uses MUI.

### 2.2 Config and build

- Replace the manual `federation({ shared: ... })` block with `createOrcaFederationOptions({ name: "orca-host", remotes: {} })`.
- Preserve `base`, `server`, `resolve`, and `build`.
- Add `orca-deps check` before the Vite build, either in the `build` script or as an explicit CI step.
- Run `bun install`, `orca-deps sync`, `orca-deps check`.

### 2.3 Verification and gate

- `bun run lint`, `bun run typecheck`, `bun run build`.
- Boot the host and load one remote; confirm one React `19.2.7`, React subpaths present, `loaded-first`, `strictVersion: false`, no #527.
- Check `window.__FEDERATION__.__SHARE__`.
- Visual parity check for the orca-ui components the host imports (`PageHeader`, `DetailLayout`, `TableSkeleton`, etc.) after the 0.5 → 1.5 antd change.
- **Gate:** if the 1.5 UI change is not acceptable, stop. Do not migrate remotes to share `@doublefin/orca-ui`; keep the host on its manual config until a separate UI migration is approved.

Deploy the host before any remote adopts the factory.

## Phase 3 — remotes (`orca-subapps`)

### 3.1 Canary

Migrate `employee-onboarding-agent` first. It has direct MUI imports and a router skew (`8.5.0`), so it exercises the risky paths.

- `@doublefin/orca-ui@1.6.0`, `@module-federation/vite@1.23.10`
- `orca-deps sync`, `bun install`, `orca-deps check`, `bun run build`
- Replace the shared block with `createOrcaFederationOptions`; preserve `name`, `filename`, `exposes`
- Verify against the migrated host before touching the other 11.

### 3.2 Remaining 11

`compensation-planning-app`, `employee-listening-action`, `employee-offboarding-agent-0702`, `employee-recognition-app`, `executive-board-workforce-reporting`, `hiring-plan-opening-management`, `org-chart-planning`, `pay-equity-review`, `people-analytics-platform`, `performance-improvement-plan-agent`, `performance-management`.

For each app:

- Install `@doublefin/orca-ui@1.6.0` and the pinned MF plugin.
- Run `orca-deps sync`, `bun install`, `orca-deps check`.
- Replace the manual shared map, `strictVersion: true` entries, and any `@emotion/*` shares with the factory.
- Preserve `name`, `filename`, `exposes`, and any app-specific Vite settings.
- Update `build` to run `orca-deps check` before the existing `tsc` / `vite build` chain.
- Remove `@emotion/*` only from apps with no MUI imports. Keep it in `employee-onboarding-agent`, `performance-improvement-plan-agent`, and the host.
- `org-chart-planning` needs no v7 special case; it is already `8.5.1`.

### 3.3 Retire the second authority

- Delete `orca-subapps/sync-versions.mjs`.
- Delete `orca-subapps/package.json`; it exists only to hold the duplicate pins and the sync script.
- Confirm no script, workflow, or doc references either file.
- Keep `pack.sh` and `scripts/seed` unchanged.

### 3.4 CI gate

Add `orca-subapps/.github/workflows/ci.yml` with a matrix over all 12 apps:

- `bun install --frozen-lockfile`
- `bunx orca-deps check`
- `bun run build`

Add `bunx orca-deps check` to the host's `orca-frontend-ci.yml` before its build step.

No Renovate/Dependabot config exists in either repo today; do not add one as part of this change.

## Phase 4 — final verification

| Check | Pass condition |
|---|---|
| Canonical pins | `versions.ts` matches the table above |
| Host lock | React `19.2.7`, Router `8.5.1`, MUI `9.6.0`, Query `5.102.8`, orca-ui `1.6.0`, MF `1.23.10` |
| Remote locks | All 12 match the same set |
| `orca-deps check` | Exit 0 in host and all 12 remotes |
| Missing-core test | Fails when React is undeclared |
| Duplicate authority | `sync-versions.mjs` and root `package.json` gone |
| Host runtime | One React copy, no #527, `loaded-first` |
| Remote builds | 12/12 pass |
| CI | Host and subapps matrix green |
| Docs | ADR/guide match the code |
| PR #39 | Corrected pins and W1 note posted |

## Risks and rollback

- **Host antd migration:** the highest risk. `orca-ui 1.5` replaces the MUI-based component implementations with antd. The host's own MUI pages remain. If visual or API parity fails, stop Phase 2 and keep the host on 0.5 until a dedicated UI migration is approved.
- **MF `1.23.10`:** no host/remote has built with it yet. Canary the host and one remote. Fall back to `1.21.1` only if the build or `loaded-first` behavior fails.
- **MUI `9.6.0`:** host's `@mui/x-date-pickers 9.10.1` and `@mui/icons-material 9.2.0` declare `^9` compatibility. If a build fails, fall back to `9.5.0` and record the exception.
- **React `19.2.7`:** this is the safest pin, not a downgrade from the locks. Do not silently move to `19.2.8`.
- **Deleting the root package:** verified no references today. If external tooling uses `orca-subapps` root scripts, add a thin wrapper later; do not restore the duplicate version data.
- **Ordering:** host must deploy before remotes. `loaded-first` makes a remote-first rollout reuse stale host singletons.

## Out of scope

- React `19.2.8` upgrade
- Full MUI-to-antd redesign of the host's own pages
- Removing `@emotion/*` from any MUI consumer
- New automated tests for the CLI
- Unrelated refactors

## Approval gates

1. Confirm React `19.2.7` (recommended) rather than `19.2.8`.
2. Approve the host `@doublefin/orca-ui@1.6.0` + `antd@6` migration.
3. Approve MF `1.23.10` with the canary gate.
4. Approve deleting `orca-subapps/package.json` and `sync-versions.mjs`.
5. Approve migrating all 12 remotes rather than the plan's original 5.

If all five are accepted, execution starts with Phase 1 on PR #39, then the host, then the remotes.
