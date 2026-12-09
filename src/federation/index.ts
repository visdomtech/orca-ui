import type { federation } from "@module-federation/vite";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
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
export const ORCA_UI_VERSION = pkg.version;
export const ORCA_SHARE_STRATEGY = "loaded-first" as const;

function toMinimumRange(exactVersion: string): string {
  const [major, minor] = exactVersion.split(".");
  return major === "0" ? `^0.${minor}.0` : `^${major}.${minor}.0`;
}

// Minimum host release that may serve remotes its orca-ui copy. The floor
// follows the package's major/minor release line. A host below that line would
// hand remotes a component set compiled against an older API. This is the one
// share that is strict: the skew fails at startup instead of degrading to a
// warning.
const ORCA_UI_REQUIRED_VERSION = toMinimumRange(ORCA_UI_VERSION);

function toCompatibleRange(exactVersion: string): string {
  const [major, minor] = exactVersion.split(".");
  return major === "0" ? `^0.${minor}` : `^${major}`;
}

function singletonShare(requiredVersion: string): SharedItemConfig {
  return { singleton: true, strictVersion: false, requiredVersion };
}

// Optional shared packages are only safe to share when the consumer installs
// them. MUI is used by some remotes but not all; sharing it unconditionally
// makes Rollup fail to resolve "@mui/material" in MUI-free apps.
function isPackageInstalled(name: string): boolean {
  const consumerRequire = createRequire(pathToFileURL(path.join(process.cwd(), "package.json")).href);
  try {
    consumerRequire.resolve(`${name}/package.json`);
    return true;
  } catch {
    return false;
  }
}

export function getOrcaSharedDeps(
  overrides: Record<string, SharedItemConfig | false> = {},
): Record<string, SharedItemConfig> {
  const reactRange = toCompatibleRange(ORCA_PLATFORM_VERSIONS.react);
  const reactDomRange = toCompatibleRange(ORCA_PLATFORM_VERSIONS["react-dom"]);

  const baseShared: Record<string, SharedItemConfig> = {
    react: singletonShare(reactRange),
    "react/jsx-runtime": singletonShare(reactRange),
    "react/jsx-dev-runtime": singletonShare(reactRange),
    "react-dom": singletonShare(reactDomRange),
    "react-dom/client": singletonShare(reactDomRange),
    "react-router": singletonShare(toCompatibleRange(ORCA_PLATFORM_VERSIONS["react-router"])),
    // orca-ui renders antd components. Sharing antd puts them on the same
    // instance as the app's <ConfigProvider>, so per-app themes reach them.
    antd: singletonShare(toCompatibleRange(ORCA_PLATFORM_VERSIONS.antd)),
    "@tanstack/react-query": singletonShare(
      toCompatibleRange(ORCA_PLATFORM_VERSIONS["@tanstack/react-query"]),
    ),
    "@doublefin/orca-ui": {
      singleton: true,
      strictVersion: true,
      requiredVersion: ORCA_UI_REQUIRED_VERSION,
    },
  };

  if (isPackageInstalled("@mui/material")) {
    baseShared["@mui/material"] = singletonShare(
      toCompatibleRange(ORCA_PLATFORM_VERSIONS["@mui/material"]),
    );
  }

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
