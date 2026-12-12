import type { GlobalToken } from "antd";

import { activeTonePalette, type Tone } from "./palette";

export type ChartTone = Tone;

/**
 * Chart tone colors. They follow the theme in force, resolved from the applied
 * revision rather than from the DOM, so a chart never calls `getComputedStyle`
 * and never re-measures per render. Explicit data colors passed by a caller
 * still win: they describe data, not chrome.
 *
 * The `token` parameter is kept for callers built against the old signature; it
 * is no longer read.
 */
export function toneColor(_token: GlobalToken | undefined, tone: ChartTone): string {
  return activeTonePalette()[tone].dot;
}

/** @deprecated Use `toneColor(token, tone)`, which follows the active theme. */
export const SERIES_PALETTE: ChartTone[] = ["info", "accent", "success", "warning", "danger", "neutral"];
