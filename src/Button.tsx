import { Button as AntButton, type ButtonProps as AntButtonProps } from "antd";
import { forwardRef, type ReactNode } from "react";

/**
 * `soft` is the coloured counterpart of `secondary`: a light brand-tinted fill
 * for frequent actions that sit beside a single `primary` one.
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

// Forwards its ref to the <button> (or <a> when given an href), so wrappers such as antd's Dropdown can
// move focus back to it (e.g. when a menu closes on Escape).
export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", leading, trailing, loading = false, children, ...rest },
  ref,
) {
  const ant = VARIANT_TO_ANT[variant];
  return (
    <AntButton
      {...rest}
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
