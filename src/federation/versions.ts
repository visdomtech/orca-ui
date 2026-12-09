// Canonical versions for the Orca federated platform.
// Verified on 2026-12-09 against the orca-host and all 12 remote lockfiles:
// every host and remote app resolves React 19.2.7, which is the version the
// fleet aligned on to fix Module Federation #527. React 19.2.8 is a separate
// upgrade that needs a new runtime check. Router, MUI, antd, and Query pins are
// the highest locked host/remote versions; the host upgrades first.
// antd is shared because orca-ui renders antd components: one instance keeps
// them on the same ConfigProvider as the app that renders them.
// Consumers pin these exact versions in package.json; the federation config
// emits compatible ranges with `strictVersion: false` so rolling deploys reuse
// whichever singleton loaded first. `@doublefin/orca-ui` is the exception: its
// share hard-requires ^1.6.0 so an old host fails at startup instead of
// serving remotes an older component set.
export const ORCA_PLATFORM_VERSIONS = {
  react: "19.2.7",
  "react-dom": "19.2.7",
  "react-router": "8.5.1",
  antd: "6.7.3",
  "@mui/material": "9.6.0",
  "@tanstack/react-query": "5.102.8",
} as const;

// Pin @module-federation/vite across repos so runtime bridges stay compatible.
export const ORCA_BUILD_TOOL_VERSIONS = {
  "@module-federation/vite": "1.23.10",
} as const;

export type OrcaSharedPackage = keyof typeof ORCA_PLATFORM_VERSIONS;
