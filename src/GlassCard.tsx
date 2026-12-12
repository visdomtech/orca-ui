import type { CSSProperties, ReactNode } from "react";

export interface GlassCardProps {
  children: ReactNode;
  /** Padding. Defaults to the theme's card padding (20 when no theme is applied). */
  padding?: number | string;
  /** Border radius. Defaults to the theme's large radius (16 when no theme is applied). */
  borderRadius?: number | string;
  style?: CSSProperties;
}

export function GlassCard({ children, padding = "var(--orca-card-padding, 20px)", borderRadius = "var(--orca-radius-lg, 16px)", style }: GlassCardProps) {
  return (
    <div
      style={{
        padding,
        borderRadius,
        background: "var(--lm-glass-bg, rgba(255,255,255,0.45))",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid var(--lm-glass-border, rgba(255,255,255,0.6))",
        boxShadow:
          "var(--lm-glass-shadow, inset 0 1px 0 rgba(255,255,255,0.8), 0 8px 32px -4px rgba(15,23,42,0.08), 0 2px 8px -2px rgba(91,108,255,0.06))",
        position: "relative",
        overflow: "hidden",
        transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
