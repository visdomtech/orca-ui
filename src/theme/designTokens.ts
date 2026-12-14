/**
 * The hand-chosen half of DESIGN.md's token block: wording, the type scale,
 * motion and the component list. The rest (colours, radii, spacing) is derived
 * from the theme code in designMd.ts. `bun run design:generate` writes both
 * into DESIGN.md, and `bun run design:check` fails when the file is stale.
 * Pure data: no node or DOM imports, so the readability check can use it too.
 */

import { BUTTON_SM_RADIUS_OFFSET, type DENSITY_SCALE } from "./css";
import type { ColorMode, Density } from "./model";

/** The first line of the generated front matter. */
export const GENERATED_NOTICE =
  "Generated in the orca-ui repository from src/theme by bun run design:generate. In an app, don't edit this file: the published theme sets the live values.";

export const DESCRIPTION = [
  "Design system for the Orca host and every Orca sub-app. Token names match the",
  "runtime CSS variables: colors.light.brand-soft is --orca-color-brand-soft,",
  "spacing.card-padding is --orca-card-padding. Values are the built-in default",
  "theme; the theme the backend publishes can change them at runtime.",
];

export const PRIMARY_COMMENT =
  'Alias for tools that expect a "primary" role; in code use --orca-color-brand.';

/** rgba variables DESIGN.md names in prose instead of listing as tokens. */
export const PROSE_ONLY: ReadonlySet<string> = new Set(["--orca-color-focus-ring", "--orca-shadow-overlay"]);

/** DESIGN.md spacing names for the DENSITY_SCALE fields, in the order the file lists them. */
export const SPACING: Record<keyof (typeof DENSITY_SCALE)[Density], string> = {
  space1: "space-1",
  space2: "space-2",
  space3: "space-3",
  space4: "space-4",
  controlHeight: "control-height",
  controlHeightSM: "control-height-sm",
  controlHeightLG: "control-height-lg",
  rowHeight: "row-height",
  cardPadding: "card-padding",
  formGap: "form-gap",
  toolbarGap: "toolbar-gap",
  containerPadding: "container-padding",
  overlayPadding: "overlay-padding",
};

/** DESIGN.md rounded names for the --orca-radius* variables; `full` is the constant pill. */
export const RADIUS: Record<string, string> = {
  "--orca-radius-sm": "sm",
  "--orca-radius": "md",
  "--orca-radius-lg": "lg",
};
export const RADIUS_FULL_PX = 9999;

export interface TypeStyle {
  name: string;
  mono?: boolean;
  /** Pixels, or "base" to follow the theme's typography.baseSizePx. */
  size: number | "base";
  weight: number;
  /** Kept as written so 1 and 1.5715 print the way the file has them. */
  lineHeight: string;
  letterSpacing?: string;
  fontFeature?: string;
}

export const TYPE_SCALE: TypeStyle[] = [
  { name: "kpi-value", size: 28, weight: 700, lineHeight: "1", letterSpacing: "-0.02em", fontFeature: '"tnum"' },
  { name: "kpi-value-sm", size: 18, weight: 600, lineHeight: "1", letterSpacing: "-0.02em", fontFeature: '"tnum"' },
  { name: "headline-md", size: 20, weight: 600, lineHeight: "1.4" },
  { name: "title-md", size: 17, weight: 600, lineHeight: "1.25", letterSpacing: "-0.01em" },
  { name: "title-sm", size: 16, weight: 600, lineHeight: "1.5" },
  { name: "body-md", size: "base", weight: 400, lineHeight: "1.5715" },
  { name: "body-strong", size: "base", weight: 600, lineHeight: "1.5715" },
  { name: "label-md", size: "base", weight: 500, lineHeight: "1.5715" },
  { name: "label-sm", size: 13, weight: 500, lineHeight: "1.385" },
  { name: "body-sm", size: 12, weight: 400, lineHeight: "1.667" },
  { name: "label-caps", size: 11, weight: 600, lineHeight: "1.45", letterSpacing: "0.08em" },
  { name: "mono-sm", mono: true, size: 12, weight: 400, lineHeight: "1.667" },
];

export const MOTION = [
  { name: "state-change", duration: "150ms" },
  { name: "lift", duration: "200ms" },
  { name: "progress", duration: "250ms" },
];

export type PropKey = "backgroundColor" | "textColor" | "typography" | "rounded" | "padding" | "height" | "width" | "size";

export interface ComponentProp {
  key: PropKey;
  /** A colour role of the component's mode, a token path such as "rounded.md", or a pixel size. */
  value: { color: string } | { ref: string } | { px: number } | { radiusOffset: number };
}

export interface ComponentToken {
  name: string;
  /** Which colour group the component's colour references point into. */
  mode: ColorMode;
  props: ComponentProp[];
}

const bg = (role: string): ComponentProp => ({ key: "backgroundColor", value: { color: role } });
const fg = (role: string): ComponentProp => ({ key: "textColor", value: { color: role } });
const type = (name: string): ComponentProp => ({ key: "typography", value: { ref: `typography.${name}` } });
const rounded = (name: string): ComponentProp => ({ key: "rounded", value: { ref: `rounded.${name}` } });
const padding = (name: string): ComponentProp => ({ key: "padding", value: { ref: `spacing.${name}` } });
const height = (name: string): ComponentProp => ({ key: "height", value: { ref: `spacing.${name}` } });
const width = (name: string): ComponentProp => ({ key: "width", value: { ref: `spacing.${name}` } });
const heightPx = (px: number): ComponentProp => ({ key: "height", value: { px } });
const sizePx = (px: number): ComponentProp => ({ key: "size", value: { px } });
/** Radius plus an offset, like antd's small button. */
const roundedFromRadius = (radiusOffset: number): ComponentProp => ({ key: "rounded", value: { radiusOffset } });

const component = (name: string, mode: ColorMode, ...props: ComponentProp[]): ComponentToken => ({ name, mode, props });

let components: ComponentToken[] | undefined;

/**
 * DESIGN.md's component list. Built on first use, so a bundle that never
 * calls it (most apps) drops the data: a module-level array built from
 * function calls would stay in every consumer's bundle.
 */
export function componentTokens(): readonly ComponentToken[] {
  components ??= [
    component("page", "light", bg("canvas"), fg("text"), type("body-md"), padding("container-padding")),
    component("page-dark", "dark", bg("canvas"), fg("text")),
    component("subapp-header", "light", bg("brand"), fg("brand-contrast"), type("title-md")),
    component("subapp-header-dark", "dark", bg("brand"), fg("brand-contrast")),
    component("page-title", "light", fg("text"), type("headline-md")),
    component("card", "light", bg("surface"), fg("text"), rounded("lg"), padding("card-padding")),
    component("card-dark", "dark", bg("surface"), fg("text")),
    component("card-secondary-text", "light", bg("surface"), fg("text-muted"), type("body-sm")),
    component("card-secondary-text-dark", "dark", bg("surface"), fg("text-muted")),
    component("panel-raised", "light", bg("surface-raised"), fg("text"), rounded("md")),
    component("panel-raised-dark", "dark", bg("surface-raised"), fg("text")),
    component("section-label", "light", fg("text-muted"), type("label-caps")),
    component("kpi-tile", "light", bg("surface"), fg("text"), type("kpi-value"), rounded("lg")),
    component("button-primary", "light", bg("brand"), fg("brand-contrast"), type("label-md"), rounded("md"), height("control-height")),
    component("button-primary-hover", "light", bg("brand-hover"), fg("brand-contrast")),
    component("button-primary-active", "light", bg("brand-active"), fg("brand-contrast")),
    component("button-primary-dark", "dark", bg("brand"), fg("brand-contrast")),
    component("button-primary-dark-hover", "dark", bg("brand-hover"), fg("brand-contrast")),
    component("button-primary-dark-active", "dark", bg("brand-active"), fg("brand-contrast")),
    component("button-soft", "light", bg("brand-soft"), fg("brand"), rounded("md")),
    component("button-soft-dark", "dark", bg("brand-soft"), fg("brand")),
    component("button-secondary", "light", bg("surface"), fg("text"), rounded("md")),
    component("button-danger", "light", bg("danger"), fg("danger-contrast"), rounded("md")),
    component("button-danger-hover", "light", bg("danger-hover"), fg("danger-contrast")),
    component("button-danger-active", "light", bg("danger-active"), fg("danger-contrast")),
    component("button-danger-dark", "dark", bg("danger"), fg("danger-contrast")),
    component("button-danger-dark-hover", "dark", bg("danger-hover"), fg("danger-contrast")),
    component("button-danger-dark-active", "dark", bg("danger-active"), fg("danger-contrast")),
    component("button-sm", "light", height("control-height-sm"), roundedFromRadius(BUTTON_SM_RADIUS_OFFSET)),
    component("input", "light", bg("surface"), fg("text"), rounded("md"), height("control-height")),
    component("table-header", "light", bg("canvas"), fg("text"), type("body-strong")),
    component("table-header-dark", "dark", bg("canvas"), fg("text")),
    component("table-row", "light", bg("surface"), fg("text")),
    component("chip-success", "light", bg("success-soft"), fg("success-strong"), type("label-sm"), rounded("md")),
    component("chip-success-dark", "dark", bg("success-soft"), fg("success-strong")),
    component("chip-success-solid", "light", bg("success"), fg("success-contrast")),
    component("chip-success-solid-dark", "dark", bg("success"), fg("success-contrast")),
    component("chip-warning", "light", bg("warning-soft"), fg("warning-strong"), type("label-sm"), rounded("md")),
    component("chip-warning-dark", "dark", bg("warning-soft"), fg("warning-strong")),
    component("chip-warning-solid", "light", bg("warning"), fg("warning-contrast")),
    component("chip-warning-solid-dark", "dark", bg("warning"), fg("warning-contrast")),
    component("chip-danger", "light", bg("danger-soft"), fg("danger-strong"), type("label-sm"), rounded("md")),
    component("chip-danger-dark", "dark", bg("danger-soft"), fg("danger-strong")),
    component("chip-danger-solid", "light", bg("danger"), fg("danger-contrast")),
    component("chip-danger-solid-dark", "dark", bg("danger"), fg("danger-contrast")),
    component("chip-info", "light", bg("info-soft"), fg("info-strong"), type("label-sm"), rounded("md")),
    component("chip-info-dark", "dark", bg("info-soft"), fg("info-strong")),
    component("chip-info-solid", "light", bg("info"), fg("info-contrast")),
    component("chip-info-solid-dark", "dark", bg("info"), fg("info-contrast")),
    component("chip-accent", "light", bg("accent-soft"), fg("text"), type("label-sm"), rounded("md")),
    component("chip-accent-dark", "dark", bg("accent-soft"), fg("text")),
    component("divider", "light", bg("border"), heightPx(1)),
    component("divider-dark", "dark", bg("border"), heightPx(1)),
    component("divider-strong", "light", bg("border-strong"), heightPx(1)),
    component("divider-strong-dark", "dark", bg("border-strong"), heightPx(1)),
    component("accent-mark", "light", bg("accent"), sizePx(6), rounded("full")),
    component("accent-mark-dark", "dark", bg("accent"), sizePx(6), rounded("full")),
    component("modal", "light", bg("surface"), fg("text"), rounded("lg"), padding("overlay-padding"), width("modal-width.md")),
  ];
  return components;
}
