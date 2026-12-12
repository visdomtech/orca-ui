/**
 * Standalone entry root. Each sub-app's `main.tsx` mounts this around its
 * `OrcaApp` so `bun run dev` renders with the same built-in default contract as
 * a host cold start — no host globals, no backend theme, no network call.
 *
 * Module Federation never loads `main.tsx`, so this root never wraps a remote.
 */

import type { ReactNode } from "react";

import { DEFAULT_THEME } from "./default";
import type { OrcaTheme } from "./model";
import { OrcaThemeProvider } from "./OrcaThemeProvider";

export interface OrcaStandaloneRootProps {
  children: ReactNode;
  /** Override for hosts of a specific app; defaults to the shared contract. */
  theme?: OrcaTheme;
}

export function OrcaStandaloneRoot({ children, theme = DEFAULT_THEME }: OrcaStandaloneRootProps) {
  return (
    <OrcaThemeProvider theme={theme} endpoint={null}>
      {children}
    </OrcaThemeProvider>
  );
}
