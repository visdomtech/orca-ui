#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { ORCA_PLATFORM_VERSIONS, ORCA_BUILD_TOOL_VERSIONS } from "../dist/federation.mjs";

const mode = process.argv[2]; // "sync" | "check"
const pkgPath = path.resolve(process.cwd(), "package.json");
const pkgJson = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const appRequire = createRequire(pathToFileURL(pkgPath).href);

function declaredSection(pkg, name) {
  if (pkg.dependencies?.[name]) return "dependencies";
  if (pkg.devDependencies?.[name]) return "devDependencies";
  return name === "react" || name === "react-dom" ? "dependencies" : null;
}

if (mode === "sync") {
  pkgJson.dependencies ??= {};
  pkgJson.devDependencies ??= {};

  for (const [name, exactVersion] of Object.entries(ORCA_PLATFORM_VERSIONS)) {
    const section = declaredSection(pkgJson, name);
    if (section) {
      pkgJson[section][name] = exactVersion;
    }
  }

  for (const [name, exactVersion] of Object.entries(ORCA_BUILD_TOOL_VERSIONS)) {
    if (pkgJson.devDependencies[name] || pkgJson.dependencies[name]) {
      const target = pkgJson.dependencies[name] ? "dependencies" : "devDependencies";
      pkgJson[target][name] = exactVersion;
    }
  }

  fs.writeFileSync(pkgPath, JSON.stringify(pkgJson, null, 2) + "\n");
  console.log("[orca-deps] Synced package.json to canonical Orca platform versions.");
  process.exit(0);
}

if (mode === "check") {
  const errors = [];
  const allExpected = { ...ORCA_PLATFORM_VERSIONS, ...ORCA_BUILD_TOOL_VERSIONS };

  for (const [name, expected] of Object.entries(allExpected)) {
    const declared = pkgJson.dependencies?.[name] ?? pkgJson.devDependencies?.[name];
    if (!declared) continue;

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
