import { ConfigProvider, Segmented } from "antd";
import { useContext, type ReactNode } from "react";

export type SegmentedControlSize = "sm" | "md";

export interface SegmentedControlOption<V extends string = string> {
  value: V;
  label: ReactNode;
  count?: number;
  disabled?: boolean;
}

export interface SegmentedControlProps<V extends string = string> {
  options: SegmentedControlOption<V>[];
  value: V;
  onChange: (next: V) => void;
  size?: SegmentedControlSize;
  fullWidth?: boolean;
  "aria-label"?: string;
}

const mix = (color: string, pct: number, base: string) =>
  `color-mix(in srgb, ${color} ${pct}%, ${base})`;

function CountBadge({
  count,
  selected,
  disabled,
  prefix,
}: {
  count: number;
  selected: boolean;
  disabled?: boolean;
  prefix: string;
}) {
  const v = (name: string) => `var(--${prefix}-${name})`;
  return (
    <span
      style={{
        display: "inline-block",
        minWidth: 20,
        height: 18,
        padding: "0 6px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        lineHeight: "18px",
        textAlign: "center",
        fontVariantNumeric: "tabular-nums",
        opacity: disabled ? 0.5 : 1,
        background: selected
          ? mix(v("color-primary"), 12, v("color-bg-container"))
          : mix(v("color-text"), 8, "transparent"),
        color: selected ? v("color-primary") : v("color-text-secondary"),
        transition: `background-color ${v("motion-duration-mid")}, color ${v("motion-duration-mid")}`,
      }}
    >
      {count}
    </span>
  );
}

/**
 * Mutually exclusive view toggle on antd's Segmented. The track, thumb, sizes
 * and motion come from the surrounding theme (`orcaAntdLightTheme.components.
 * Segmented`), so consumers can override them there. This component adds the
 * hairline track border and the count badges, both drawn from antd's token
 * variables so they follow the active theme.
 */
export function SegmentedControl<V extends string = string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidth,
  "aria-label": ariaLabel,
}: SegmentedControlProps<V>) {
  const prefix = useContext(ConfigProvider.ConfigContext).getPrefixCls();
  return (
    <Segmented<V>
      value={value}
      onChange={(v) => onChange(v as V)}
      size={size === "sm" ? "small" : "middle"}
      block={fullWidth}
      aria-label={ariaLabel}
      style={{ boxShadow: `inset 0 0 0 1px var(--${prefix}-color-border-secondary)` }}
      options={options.map((o) => ({
        value: o.value,
        disabled: o.disabled,
        label: (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: size === "sm" ? 13 : 14,
              fontWeight: 500,
            }}
          >
            {o.label}
            {typeof o.count === "number" && (
              <CountBadge count={o.count} selected={o.value === value} disabled={o.disabled} prefix={prefix} />
            )}
          </span>
        ),
      }))}
    />
  );
}
