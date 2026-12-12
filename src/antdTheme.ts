/**
 * antd adapter for the theme contract. Exactly one provider in the tree (the
 * host, or a standalone entry point) builds this config; federated remotes
 * inherit it through React context and the root CSS variables.
 *
 * Only the root provider sets antd's `cssVar` option, so token variables exist
 * once for the whole document.
 */

import type { ThemeConfig } from "antd";

import { contrastOn, DENSITY_SCALE } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode, OrcaTheme } from "./theme/model";

/** Builds the antd theme for one contract document in one color mode. */
export function orcaAntdTheme(theme: OrcaTheme, mode: ColorMode): ThemeConfig {
  const palette = theme.palettes[mode];
  const scale = DENSITY_SCALE[theme.density] ?? DENSITY_SCALE.comfortable;
  const { brand, canvas, surface, text, textMuted, border, info, success, warning, danger } = palette;
  const radius = theme.radiusPx;

  return {
    // The root provider owns CSS-variable mode. A nested provider that tried to
    // set it would fork the variable namespace, so remotes never call this.
    cssVar: { key: "orca" },
    token: {
      // Brand and status colors.
      colorPrimary: brand,
      colorInfo: info,
      colorSuccess: success,
      colorWarning: warning,
      colorError: danger,
      colorLink: brand,

      // Surfaces and ink.
      colorBgLayout: canvas,
      colorBgContainer: surface,
      colorBgElevated: surface,
      colorText: text,
      colorTextSecondary: textMuted,
      colorBorder: border,
      colorBorderSecondary: border,

      // Chrome.
      borderRadius: radius,
      borderRadiusLG: radius + 4,
      // antd derives 4 from a 6px base radius; keep that relation so small
      // controls stay visually distinct from the button override below.
      borderRadiusSM: Math.max(radius - 2, 0),
      fontFamily: theme.typography.fontFamily,
      fontSize: theme.typography.baseSizePx,
      controlHeight: scale.controlHeight,
      controlHeightSM: scale.controlHeightSM,
      controlHeightLG: scale.controlHeightLG,

      boxShadow: "0 1px 2px rgba(27, 26, 23, 0.04), 0 2px 8px rgba(27, 26, 23, 0.04)",
      boxShadowSecondary: "0 1px 2px rgba(27, 26, 23, 0.04)",
    },
    components: {
      Button: {
        fontWeight: 500,
        primaryShadow: "none",
        defaultShadow: "none",
        primaryColor: contrastOn(brand),
        // Small buttons share the small-control height instead of squeezing
        // 14px text into a 24px box.
        contentFontSizeSM: 12,
        onlyIconSizeSM: 14,
        paddingInlineSM: 9,
        borderRadiusSM: Math.max(radius - 1, 0),
      },
      Segmented: {
        // Tracks and thumbs reference antd token variables so they follow the
        // active mode without a second theme object.
        trackPadding: 3,
        trackBg: "color-mix(in srgb, var(--ant-color-text) 6%, var(--ant-color-bg-container))",
        itemColor: textMuted,
        itemHoverColor: text,
        itemHoverBg: "color-mix(in srgb, var(--ant-color-text) 5%, transparent)",
        itemActiveBg: "color-mix(in srgb, var(--ant-color-text) 9%, transparent)",
        itemSelectedBg: "var(--ant-color-bg-container)",
        itemSelectedColor: "var(--ant-color-primary)",
        boxShadowTertiary:
          "0 1px 2px color-mix(in srgb, var(--ant-color-text) 12%, transparent), 0 0 0 1px color-mix(in srgb, var(--ant-color-text) 5%, transparent)",
        controlHeight: scale.controlHeight,
        controlHeightSM: scale.controlHeightSM,
        controlPaddingHorizontal: 14,
        controlPaddingHorizontalSM: 10,
        borderRadius: radius + 4,
        borderRadiusSM: Math.max(radius + 1, 0),
        borderRadiusXS: 4,
        motionDurationSlow: "0.28s",
        motionEaseInOut: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      Table: {
        headerBg: canvas,
        headerColor: text,
        headerSplitColor: border,
        borderColor: border,
      },
      Card: {
        colorBorderSecondary: border,
        bodyPadding: scale.cardPadding,
      },
      Layout: {
        bodyBg: canvas,
        headerBg: surface,
        siderBg: surface,
      },
    },
  };
}

/**
 * @deprecated Import `orcaAntdTheme(theme, mode)` from the theme module. This
 * light-only constant stays for remotes built before the shared theme existed.
 */
export const orcaAntdLightTheme: ThemeConfig = orcaAntdTheme(DEFAULT_THEME, "light");

/**
 * @deprecated Import `orcaAntdTheme(theme, mode)` from the theme module.
 */
export const orcaAntdDarkTheme: ThemeConfig = orcaAntdTheme(DEFAULT_THEME, "dark");
