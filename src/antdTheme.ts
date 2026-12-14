/**
 * antd adapter for the theme contract. Exactly one provider in the tree (the
 * host, or a standalone entry point) builds this config; federated remotes
 * inherit it through React context and the root CSS variables.
 *
 * Only the root provider sets antd's `cssVar` option, so token variables exist
 * once for the whole document.
 */

import { theme as antdTheme, type MappingAlgorithm, type ThemeConfig } from "antd";

import { BUTTON_SM_RADIUS_OFFSET, contrastOn, DENSITY_SCALE, fillStates, mix } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode, OrcaTheme } from "./theme/model";

const brandAlgorithms = new Map<string, MappingAlgorithm>();

/**
 * antd's algorithm remaps the brand in dark mode and lightens link text on
 * hover. This step keeps the theme's brand, and moves hovered and pressed brand
 * text toward `text` so it stays readable on the surface. A nested provider
 * that seeds its own primary colour keeps antd's result. One function per
 * brand, text and mode: antd caches derived tokens by algorithm identity.
 */
function keepBrand(brand: string, text: string, mode: ColorMode): MappingAlgorithm {
  const key = `${brand}|${text}|${mode}`;
  let algorithm = brandAlgorithms.get(key);
  if (!algorithm) {
    const weight = mode === "light" ? 0.12 : 0.16;
    const hover = mix(brand, text, weight);
    const active = mix(brand, text, weight * 1.8);
    algorithm = (seed, map) =>
      seed.colorPrimary !== brand
        ? map!
        : {
            ...map!,
            colorPrimary: brand,
            colorPrimaryHover: hover,
            colorPrimaryActive: active,
            colorPrimaryText: brand,
            colorPrimaryTextHover: hover,
            colorPrimaryTextActive: active,
            colorLink: brand,
            colorLinkHover: hover,
            colorLinkActive: active,
          };
    brandAlgorithms.set(key, algorithm);
  }
  return algorithm;
}

/** Builds the antd theme for one contract document in one color mode. */
export function orcaAntdTheme(theme: OrcaTheme, mode: ColorMode): ThemeConfig {
  const palette = theme.palettes[mode];
  const scale = DENSITY_SCALE[theme.density] ?? DENSITY_SCALE.comfortable;
  const { brand, canvas, surface, text, textMuted, border, info, success, warning, danger } = palette;
  const radius = theme.radiusPx;
  // Segmented nests a 3px track gap at both sizes; derive the thumb from the
  // published radius instead of assuming antd's 6px default.
  const thumbRadius = Math.max(radius - 2, 0);
  // The label colour on a solid brand fill; dark on the default dark brand.
  const brandLabel = contrastOn(brand);
  // Hovered and pressed brand fills that keep that label readable.
  const brandFill = fillStates(brand, palette, mode);

  return {
    // Derived tokens (fills, disabled text, spotlights, split lines) come from
    // the algorithm; without switching it a dark palette keeps light values.
    algorithm: [mode === "dark" ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm, keepBrand(brand, text, mode)],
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
        primaryColor: brandLabel,
        // antd's default is white, which is under WCAG AA on the default danger.
        dangerColor: contrastOn(danger),
        // The dark algorithm would remap danger. Hover and pressed stay antd's:
        // they also colour outlined, text and link danger buttons' text. Solid
        // buttons take their hovered and pressed fills from styles.css.
        colorError: danger,
        // Small buttons share the small-control height instead of squeezing
        // 14px text into a 24px box.
        contentFontSizeSM: 12,
        onlyIconSizeSM: 14,
        paddingInlineSM: 9,
        borderRadiusSM: Math.max(radius + BUTTON_SM_RADIUS_OFFSET, 0),
      },
      // Where antd draws text or a tick on the brand fill it uses white, which
      // is under AA on a light brand such as the default dark one. Switch,
      // CheckableTag and the dark Menu share their token with non-brand fills;
      // styles.css colours those.
      Calendar: { colorTextLightSolid: brandLabel },
      Cascader: { colorWhite: brandLabel },
      Checkbox: { colorWhite: brandLabel },
      DatePicker: { colorTextLightSolid: brandLabel },
      Radio: {
        buttonSolidCheckedColor: brandLabel,
        buttonSolidCheckedHoverBg: brandFill.hover,
        buttonSolidCheckedActiveBg: brandFill.active,
        colorWhite: brandLabel,
      },
      Steps: { colorTextLightSolid: brandLabel },
      // The primary Tour's section text, close icon and indicators. Its Next
      // button hover derives from `colorWhite`; styles.css colours both buttons.
      Tour: { colorTextLightSolid: brandLabel, colorWhite: brandLabel },
      Tree: { colorWhite: brandLabel, directoryNodeSelectedColor: brandLabel },
      TreeSelect: { colorWhite: brandLabel },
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
        borderRadius: thumbRadius + 6,
        borderRadiusSM: thumbRadius + 3,
        borderRadiusXS: thumbRadius,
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
