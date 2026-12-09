// Canonical versions for the Orca federated platform.
// React and react-router pins were checked against the local orca-subapps
// fleet; re-confirm all pins against orca-host before the remote migrations.
// Consumers pin these exact versions in package.json; the federation config
// emits compatible ranges with `strictVersion: false` so rolling deploys reuse
// whichever singleton loaded first.
export const ORCA_PLATFORM_VERSIONS = {
  react: "19.2.8",
  "react-dom": "19.2.8",
  "react-router": "8.5.1",
  "@mui/material": "9.5.0",
  "@tanstack/react-query": "5.101.0",
} as const;

// Pin @module-federation/vite across repos so runtime bridges stay compatible.
export const ORCA_BUILD_TOOL_VERSIONS = {
  "@module-federation/vite": "1.23.10",
} as const;

export type OrcaSharedPackage = keyof typeof ORCA_PLATFORM_VERSIONS;
