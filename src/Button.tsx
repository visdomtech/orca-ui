import { Button as AntButton, ConfigProvider, type ButtonProps as AntButtonProps } from "antd";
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
 * hover, active, disabled and focus handling.
 *
 * The values reference antd's token variables rather than resolved colours, so
 * the browser follows the active theme (brand colour, dark algorithm, even a
 * Button-only `colorPrimary`) and nothing is computed per render: the object is
 * built once per antd prefix. The weight is set inline (600 instead of the
 * theme's 500) so the tinted label reads as clearly as a solid one.
 */
const softStyles = new Map<string, CSSProperties>();

function softStyle(prefix: string): CSSProperties {
  let style = softStyles.get(prefix);
  if (!style) {
    // Same naming as antd's genCssVar (`--<prefix>-btn-<name>`) and its token variables.
    const btn = (name: string) => `--${prefix}-btn-${name}`;
    const brand = `var(--${prefix}-color-primary)`;
    const base = `var(--${prefix}-color-bg-container)`;
    style = {
      // Brand pulled toward the ink colour: deeper on light themes, lighter on dark.
      [btn("text-color")]: mix(brand, 82, `var(--${prefix}-color-text)`),
      [btn("bg-color")]: mix(brand, 12, base),
      [btn("bg-color-hover")]: mix(brand, 19, base),
      [btn("bg-color-active")]: mix(brand, 26, base),
      [btn("border-color")]: mix(brand, 34, base),
      [btn("border-color-hover")]: mix(brand, 52, base),
      [btn("border-color-active")]: mix(brand, 66, base),
      fontWeight: 600,
    } as CSSProperties;
    softStyles.set(prefix, style);
  }
  return style;
}

// Forwards its ref to the <button> (or <a> when given an href), so wrappers such as antd's Dropdown can
// move focus back to it (e.g. when a menu closes on Escape).
export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", leading, trailing, loading = false, children, style, ...rest },
  ref,
) {
  const ant = VARIANT_TO_ANT[variant];
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const variantStyle = variant === "soft" ? softStyle(getPrefixCls()) : undefined;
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
