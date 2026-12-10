import { ConfigProvider, Segmented, theme } from "antd";
import { useMemo, type ReactNode } from "react";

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

type Token = ReturnType<typeof theme.useToken>["token"];

const mix = (color: string, pct: number, base: string) =>
  `color-mix(in srgb, ${color} ${pct}%, ${base})`;

const TRACK_PADDING = 3;
// Outer radius = inner radius + track padding, so the thumb's corners nest in the track's.
const THUMB_RADIUS = { md: 7, sm: 5 } as const;

/**
 * antd's Segmented paints the track with the layout background, so on a white
 * card it nearly vanishes, and the thumb is a flat white chip. These tokens
 * give it a visible warm track with a hairline edge, a lifted white thumb with
 * brand text, and a softer slide. Everything is mixed from the surrounding
 * theme, so it follows the brand colour and the dark algorithm.
 */
function segmentedTheme(token: Token) {
  return {
    components: {
      Segmented: {
        trackPadding: TRACK_PADDING,
        trackBg: mix(token.colorText, 6, token.colorBgContainer),
        itemColor: token.colorTextSecondary,
        itemHoverColor: token.colorText,
        itemHoverBg: mix(token.colorText, 5, "transparent"),
        itemActiveBg: mix(token.colorText, 9, "transparent"),
        itemSelectedBg: token.colorBgContainer,
        itemSelectedColor: token.colorPrimary,
        boxShadowTertiary:
          "0 1px 2px rgba(27, 26, 23, 0.10), 0 1px 1px rgba(27, 26, 23, 0.04), 0 0 0 1px rgba(27, 26, 23, 0.04)",
        controlHeight: 32,
        controlHeightSM: 28,
        controlPaddingHorizontal: 14,
        controlPaddingHorizontalSM: 10,
        borderRadius: THUMB_RADIUS.md + TRACK_PADDING,
        borderRadiusSM: THUMB_RADIUS.md,
        borderRadiusXS: THUMB_RADIUS.sm,
        motionDurationSlow: "0.28s",
        motionEaseInOut: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  };
}

function CountBadge({
  count,
  selected,
  disabled,
  token,
}: {
  count: number;
  selected: boolean;
  disabled?: boolean;
  token: Token;
}) {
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
          ? mix(token.colorPrimary, 12, token.colorBgContainer)
          : mix(token.colorText, 8, "transparent"),
        color: selected ? token.colorPrimary : token.colorTextSecondary,
        transition: `background-color ${token.motionDurationMid}, color ${token.motionDurationMid}`,
      }}
    >
      {count}
    </span>
  );
}

export function SegmentedControl<V extends string = string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidth,
  "aria-label": ariaLabel,
}: SegmentedControlProps<V>) {
  const { token } = theme.useToken();
  const localTheme = useMemo(() => segmentedTheme(token), [token]);
  return (
    <ConfigProvider theme={localTheme}>
      <Segmented<V>
        value={value}
        onChange={(v) => onChange(v as V)}
        size={size === "sm" ? "small" : "middle"}
        block={fullWidth}
        aria-label={ariaLabel}
        style={{ boxShadow: `inset 0 0 0 1px ${token.colorBorderSecondary}` }}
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
                <CountBadge count={o.count} selected={o.value === value} disabled={o.disabled} token={token} />
              )}
            </span>
          ),
        }))}
      />
    </ConfigProvider>
  );
}
