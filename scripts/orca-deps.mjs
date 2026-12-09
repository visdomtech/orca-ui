#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import {
  ORCA_PLATFORM_VERSIONS,
  ORCA_BUILD_TOOL_VERSIONS,
  ORCA_UI_VERSION,
} from "../dist/federation.mjs";

const mode = process.argv[2]; // "sync" | "check"
const pkgPath = path.resolve(process.cwd(), "package.json");
const pkgJson = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const appRequire = createRequire(pathToFileURL(pkgPath).href);

const OPTIONAL_PACKAGES = new Set(["@mui/material"]);
const RUNTIME_PACKAGES = new Set([
  ...Object.keys(ORCA_PLATFORM_VERSIONS).filter((name) => !OPTIONAL_PACKAGES.has(name)),
  "@doublefin/orca-ui",
]);
const BUILD_PACKAGES = new Set(Object.keys(ORCA_BUILD_TOOL_VERSIONS));

const ALL_EXPECTED = {
  ...ORCA_PLATFORM_VERSIONS,
  ...ORCA_BUILD_TOOL_VERSIONS,
  "@doublefin/orca-ui": ORCA_UI_VERSION,
};

function declaredSection(pkg, name, fallback) {
  if (pkg.dependencies?.[name]) return "dependencies";
  if (pkg.devDependencies?.[name]) return "devDependencies";
  return fallback;
}

if (mode === "sync") {
  pkgJson.dependencies ??= {};
  pkgJson.devDependencies ??= {};

  // Optional packages are only rewritten when the consumer already declares
  // them; adding MUI would force a share into MUI-free apps.
  for (const [name, exactVersion] of Object.entries(ORCA_PLATFORM_VERSIONS)) {
    if (OPTIONAL_PACKAGES.has(name)) {
      const section = declaredSection(pkgJson, name);
      if (section) pkgJson[section][name] = exactVersion;
      continue;
    }
    const section = declaredSection(pkgJson, name, "dependencies");
    pkgJson[section][name] = exactVersion;
  }

  // Sync is also a bootstrap: a consumer that does not declare the package yet
  // gets it at the authority's own version. Skip self when run inside orca-ui.
  if (pkgJson.name !== "@doublefin/orca-ui") {
    const section = declaredSection(pkgJson, "@doublefin/orca-ui", "dependencies");
    pkgJson[section]["@doublefin/orca-ui"] = ORCA_UI_VERSION;
  }

  for (const [name, exactVersion] of Object.entries(ORCA_BUILD_TOOL_VERSIONS)) {
    const section = declaredSection(pkgJson, name, "devDependencies");
    pkgJson[section][name] = exactVersion;
  }

  fs.writeFileSync(pkgPath, JSON.stringify(pkgJson, null, 2) + "\n");
  console.log("[orca-deps] Synced package.json to canonical Orca platform versions.");
  process.exit(0);
}

if (mode === "check") {
  const errors = [];

  for (const [name, expected] of Object.entries(ALL_EXPECTED)) {
    const declared = pkgJson.dependencies?.[name] ?? pkgJson.devDependencies?.[name];

    if (!declared) {
      if (RUNTIME_PACKAGES.has(name) || BUILD_PACKAGES.has(name)) {
        errors.push(`${name}: not declared in dependencies or devDependencies`);
      }
      continue;
    }

    if (declared !== expected) {
      errors.push(`${name}: package.json declares "${declared}", expected exact "${expected}"`);
    }
    try {
      const resolvedPkg = appRequire(`${name}/package.json`);
      if (resolvedPkg.version !== expected) {
        errors.push(`${name}: node_modules resolved "${resolvedPkg.version}", expected "${expected}"`);
      }
    } catch {
      errors.push(`${name}: unable to resolve installed package.json from node_modules`);
    }
  }

  if (errors.length) {
    console.error("[orca-deps] Version drift detected:\n - " + errors.join("\n - "));
    process.exit(1);
  }
  console.log("[orca-deps] All federated dependencies match canonical versions.");
  process.exit(0);
}

console.error("Usage: orca-deps <sync|check>");
process.exit(1);
