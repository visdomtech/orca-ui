import type { federation } from "@module-federation/vite";
import pkg from "../../package.json" with { type: "json" };
import { ORCA_PLATFORM_VERSIONS, ORCA_BUILD_TOOL_VERSIONS } from "./versions";

type FederationOptions = Parameters<typeof federation>[0];
type SharedConfig = NonNullable<FederationOptions["shared"]>;
type SharedItemConfig = {
  singleton?: boolean;
  requiredVersion?: string | false;
  strictVersion?: boolean;
  eager?: boolean;
  import?: string | false;
};

export { ORCA_PLATFORM_VERSIONS, ORCA_BUILD_TOOL_VERSIONS };
export const ORCA_SHARE_STRATEGY = "loaded-first" as const;

function toCompatibleRange(exactVersion: string): string {
  const [major, minor] = exactVersion.split(".");
  return major === "0" ? `^0.${minor}` : `^${major}`;
}

export function getOrcaSharedDeps(
  overrides: Record<string, SharedItemConfig | false> = {},
): Record<string, SharedItemConfig> {
  const reactRange = toCompatibleRange(ORCA_PLATFORM_VERSIONS.react);
  const reactDomRange = toCompatibleRange(ORCA_PLATFORM_VERSIONS["react-dom"]);

  const baseShared: Record<string, SharedItemConfig> = {
    react: { singleton: true, strictVersion: false, requiredVersion: reactRange },
    "react/jsx-runtime": { singleton: true, strictVersion: false, requiredVersion: reactRange },
    "react/jsx-dev-runtime": { singleton: true, strictVersion: false, requiredVersion: reactRange },
    "react-dom": { singleton: true, strictVersion: false, requiredVersion: reactDomRange },
    "react-dom/client": { singleton: true, strictVersion: false, requiredVersion: reactDomRange },
    "react-router": {
      singleton: true,
      strictVersion: false,
      requiredVersion: toCompatibleRange(ORCA_PLATFORM_VERSIONS["react-router"]),
    },
    "@mui/material": {
      singleton: true,
      strictVersion: false,
      requiredVersion: toCompatibleRange(ORCA_PLATFORM_VERSIONS["@mui/material"]),
    },
    "@tanstack/react-query": {
      singleton: true,
      strictVersion: false,
      requiredVersion: toCompatibleRange(ORCA_PLATFORM_VERSIONS["@tanstack/react-query"]),
    },
    "@doublefin/orca-ui": {
      singleton: true,
      strictVersion: false,
      requiredVersion: toCompatibleRange(pkg.version),
    },
  };

  for (const [key, value] of Object.entries(overrides)) {
    if (value === false) {
      delete baseShared[key];
    } else {
      baseShared[key] = { ...baseShared[key], ...value };
    }
  }

  return baseShared;
}

export interface CreateOrcaFederationParams
  extends Omit<FederationOptions, "shared" | "shareStrategy"> {
  sharedOverrides?: Record<string, SharedItemConfig | false>;
}

export function createOrcaFederationOptions({
  sharedOverrides,
  ...rest
}: CreateOrcaFederationParams): FederationOptions {
  return {
    ...rest,
    shareStrategy: ORCA_SHARE_STRATEGY,
    shared: getOrcaSharedDeps(sharedOverrides) as SharedConfig,
  };
}
