/**
 * Shared antd ConfigProvider theme that applies the Orca Chip Palette tokens.
 * Sub-apps import this and pass it to `<ConfigProvider theme={orcaAntdTheme}>`
 * so every antd-rendered primitive (Button, Input, Select, Table, …) picks
 * up the same brand blue, canvas, surface, ink, and font stack.
 *
 * Tone-specific accents (success/warning/danger/info/accent) match the chip
 * palette's `dot` colors so antd Alerts and Status components visually align
 * with orca-ui's Chip and Banner.
 */

import type { ThemeConfig } from "antd";

import { FONT_STACK, LIGHT_SURFACE, LIGHT_TONES } from "./palette";

export const orcaAntdLightTheme: ThemeConfig = {
  token: {
    // Brand blue — the one strong color. Use for primary buttons, focus rings, links.
    colorPrimary: LIGHT_SURFACE.brand,
    colorInfo: LIGHT_TONES.info.dot,
    colorSuccess: LIGHT_TONES.success.dot,
    colorWarning: LIGHT_TONES.warning.dot,
    colorError: LIGHT_TONES.danger.dot,

    // Surfaces & ink.
    colorBgLayout: LIGHT_SURFACE.canvas,
    colorBgContainer: LIGHT_SURFACE.surface,
    colorBgElevated: LIGHT_SURFACE.surface,
    colorText: LIGHT_SURFACE.ink,
    colorTextSecondary: LIGHT_SURFACE.ink2,
    colorBorder: LIGHT_SURFACE.line,
    colorBorderSecondary: LIGHT_SURFACE.line,

    // Chrome.
    borderRadius: 6,
    borderRadiusLG: 10,
    fontFamily: FONT_STACK,
    fontSize: 14,

    // Soft shadow consistent with the palette doc's panel style.
    boxShadow: "0 1px 2px rgba(27, 26, 23, 0.04), 0 2px 8px rgba(27, 26, 23, 0.04)",
    boxShadowSecondary: "0 1px 2px rgba(27, 26, 23, 0.04)",
  },
  components: {
    Button: {
      // Match chip solid's weight (600) when primary; inherit elsewhere.
      fontWeight: 500,
      primaryShadow: "none",
      defaultShadow: "none",
      // antd's small button squeezes 14px text into its 24px box with 7px
      // sides. Keep the 24px height every small control shares (inputs,
      // selects, antd's own Popconfirm/DatePicker/Upload buttons) and balance
      // it with 12px text, 10px sides (9 + the 1px border) and rounder
      // corners. Icon-only small buttons keep a full 14px glyph.
      contentFontSizeSM: 12,
      onlyIconSizeSM: 14,
      paddingInlineSM: 9,
      borderRadiusSM: 5,
    },
    Segmented: {
      // A visible warm track with a lifted white thumb and brand text. The
      // colours reference antd's token variables, so they follow the active
      // theme in the browser; dark themes should lighten itemSelectedBg (see
      // the showcase's Orca Dark preset). The variables assume antd's default
      // `ant` prefix. SegmentedControl adds the hairline track border and
      // count badges.
      trackPadding: 3,
      trackBg: "color-mix(in srgb, var(--ant-color-text) 6%, var(--ant-color-bg-container))",
      itemColor: LIGHT_SURFACE.ink2,
      itemHoverColor: LIGHT_SURFACE.ink,
      itemHoverBg: "color-mix(in srgb, var(--ant-color-text) 5%, transparent)",
      itemActiveBg: "color-mix(in srgb, var(--ant-color-text) 9%, transparent)",
      itemSelectedBg: "var(--ant-color-bg-container)",
      itemSelectedColor: "var(--ant-color-primary)",
      boxShadowTertiary:
        "0 1px 2px color-mix(in srgb, var(--ant-color-text) 12%, transparent), 0 0 0 1px color-mix(in srgb, var(--ant-color-text) 5%, transparent)",
      // 32px lines up with medium buttons; small stays 28px so 13px labels fit.
      controlHeight: 32,
      controlHeightSM: 28,
      controlPaddingHorizontal: 14,
      controlPaddingHorizontalSM: 10,
      // Radii nest: track = thumb + track padding (md 10 = 7 + 3, sm 7 = 4 + 3).
      borderRadius: 10,
      borderRadiusSM: 7,
      borderRadiusXS: 4,
      motionDurationSlow: "0.28s",
      motionEaseInOut: "cubic-bezier(0.22, 1, 0.36, 1)",
    },
    Table: {
      headerBg: LIGHT_SURFACE.canvas,
      headerColor: LIGHT_SURFACE.ink,
      headerSplitColor: LIGHT_SURFACE.line,
      borderColor: LIGHT_SURFACE.line,
    },
    Card: {
      colorBorderSecondary: LIGHT_SURFACE.line,
    },
    Tag: {
      // antd Tag inherits the palette tones automatically via colorSuccess etc.
    },
  },
};
