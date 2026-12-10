import {
  Button as AntButton,
  ConfigProvider,
  theme,
  type ButtonProps as AntButtonProps,
} from "antd";
import { forwardRef, useContext, type CSSProperties, type ReactNode } from "react";

/**
 * `soft` is the coloured counterpart of `secondary`: a brand-tinted fill with a
 * matching hairline border, for frequent actions that sit beside a single
 * `primary` one. It stays legible on both the canvas and white cards.
 */
export type ButtonVariant = "primary" | "soft" | "secondary" | "ghost" | "danger" | "link";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<
    AntButtonProps,
    "variant" | "size" | "type" | "danger" | "color" | "icon" | "iconPosition"
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leading?: ReactNode;
  trailing?: ReactNode;
  loading?: boolean;
}

const SIZE_MAP: Record<ButtonSize, AntButtonProps["size"]> = {
  sm: "small",
  md: "middle",
  lg: "large",
};

interface AntButtonConfig {
  type?: AntButtonProps["type"];
  danger?: boolean;
  color?: AntButtonProps["color"];
  variant?: AntButtonProps["variant"];
}

const VARIANT_TO_ANT: Record<ButtonVariant, AntButtonConfig> = {
  primary: { type: "primary" },
  soft: { color: "primary", variant: "filled" },
  secondary: { type: "default" },
  ghost: { type: "text" },
  danger: { type: "primary", danger: true },
  link: { type: "link" },
};

const mix = (color: string, pct: number, base: string) =>
  `color-mix(in srgb, ${color} ${pct}%, ${base})`;

/**
 * antd's `filled` variant paints with `colorPrimaryBg`, the palette's lightest
 * step, which almost vanishes on the canvas. Overriding the button's own CSS
 * variables gives `soft` a stronger tint and a border while keeping antd's
 * hover, active, disabled and focus handling. The colours are mixed from theme
 * tokens, so they follow any brand colour and the dark algorithm.
 */
function softVars(cssVar: (name: string) => string, token: ReturnType<typeof theme.useToken>["token"]) {
  const brand = token.colorPrimary;
  const base = token.colorBgContainer;
  return {
    // Brand pulled toward the ink colour: deeper on light themes, lighter on dark.
    [cssVar("text-color")]: mix(brand, 82, token.colorText),
    [cssVar("bg-color")]: mix(brand, 12, base),
    [cssVar("bg-color-hover")]: mix(brand, 19, base),
    [cssVar("bg-color-active")]: mix(brand, 26, base),
    [cssVar("border-color")]: mix(brand, 34, base),
    [cssVar("border-color-hover")]: mix(brand, 52, base),
    [cssVar("border-color-active")]: mix(brand, 66, base),
    fontWeight: 600,
  } as CSSProperties;
}

// Forwards its ref to the <button> (or <a> when given an href), so wrappers such as antd's Dropdown can
// move focus back to it (e.g. when a menu closes on Escape).
export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", leading, trailing, loading = false, children, style, ...rest },
  ref,
) {
  const ant = VARIANT_TO_ANT[variant];
  const { token } = theme.useToken();
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  // Same naming as antd's genCssVar: `--<prefix>-btn-<name>`.
  const cssVar = (name: string) => `--${getPrefixCls()}-btn-${name}`;
  const variantStyle = variant === "soft" ? softVars(cssVar, token) : undefined;
  return (
    <AntButton
      {...rest}
      style={variantStyle ? { ...variantStyle, ...style } : style}
      ref={ref}
      type={ant.type}
      danger={ant.danger}
      color={ant.color}
      variant={ant.variant}
      size={SIZE_MAP[size]}
      loading={loading}
      icon={leading}
    >
      {children}
      {trailing}
    </AntButton>
  );
});
