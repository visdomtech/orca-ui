// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { ConfigProvider, Input, Segmented } from "antd";
import { afterEach, describe, expect, it } from "vitest";

import { Button } from "./Button";
import { orcaAntdLightTheme, orcaAntdTheme } from "./antdTheme";
import { themeCssVars } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode } from "./theme/model";

afterEach(cleanup);

/** Every block of CSS variables antd declares on one component (`….ant-<cls>{--ant-…}`), joined. */
function componentVars(cls: string): string {
  const css = Array.from(document.querySelectorAll("style"))
    .map((s) => s.textContent ?? "")
    .join("\n");
  return Array.from(css.matchAll(new RegExp(`\\.ant-${cls}\\{(--ant-[^}]*)\\}`, "g")), (m) => m[1]).join(";");
}

function renderInTheme() {
  render(
    <ConfigProvider theme={orcaAntdLightTheme}>
      <Button size="sm">Add</Button>
      <Input size="small" aria-label="Search" />
      <Segmented size="small" options={["Day", "Week"]} />
    </ConfigProvider>,
  );
}

describe("orcaAntdLightTheme small Button", () => {
  it("uses smaller text and wider sides but keeps antd's shared small height", () => {
    renderInTheme();
    const btn = componentVars("btn");
    expect(btn).toContain("--ant-button-content-font-size-sm:12px");
    expect(btn).toContain("--ant-button-padding-inline-sm:9px");
    expect(btn).toContain("--ant-border-radius-sm:5px");
    // Icon-only small buttons keep a full-size glyph.
    expect(btn).toContain("--ant-button-only-icon-size-sm:14px");
    // Same height as small inputs and antd's own small buttons (Popconfirm, DatePicker, Upload…).
    expect(btn).not.toContain("--ant-control-height-sm");
  });

  it("leaves small inputs alone", () => {
    renderInTheme();
    expect(componentVars("input")).not.toContain("--ant-control-height-sm");
  });
});

describe("orcaAntdLightTheme danger Button", () => {
  it("writes the contrast colour on the danger fill instead of antd's white", () => {
    // White on the default danger (#D65C4F) is 3.8:1, under WCAG AA.
    renderInTheme();
    expect(componentVars("btn")).toContain("--ant-button-danger-color:#14161A");
  });
});

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each<ColorMode>(["light", "dark"])("orcaAntdTheme solid button fills in %s mode", (mode) => {
  const button = orcaAntdTheme(DEFAULT_THEME, mode).components!.Button!;
  const vars = themeCssVars(DEFAULT_THEME, mode);

  it("take the brand and danger fills from the theme, not from antd's algorithm", () => {
    expect([button.colorPrimary, button.colorPrimaryHover, button.colorPrimaryActive]).toEqual([
      vars["--orca-color-brand"],
      vars["--orca-color-brand-hover"],
      vars["--orca-color-brand-active"],
    ]);
    expect(button.colorError).toBe(vars["--orca-color-danger"]);
  });

  it("keep AA contrast for the label at rest, on hover and when pressed", () => {
    const primary = [button.colorPrimary, button.colorPrimaryHover, button.colorPrimaryActive];
    const danger = [button.colorError, button.colorErrorHover, button.colorErrorActive];
    for (const fill of primary) expect(contrast(String(button.primaryColor), String(fill)), `${fill}`).toBeGreaterThanOrEqual(4.5);
    for (const fill of danger) expect(contrast(String(button.dangerColor), String(fill)), `${fill}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("orcaAntdDarkTheme primary Button", () => {
  it("renders the dark brand, which antd's dark algorithm would otherwise remap", () => {
    render(
      <ConfigProvider theme={orcaAntdTheme(DEFAULT_THEME, "dark")}>
        <Button variant="primary">Save</Button>
      </ConfigProvider>,
    );
    expect(componentVars("btn")).toContain("--ant-color-primary:#8696F2");
  });
});

describe("orcaAntdLightTheme Segmented", () => {
  it("styles the track and thumb from the active theme's variables", () => {
    renderInTheme();
    const seg = componentVars("segmented");
    expect(seg).toMatch(/--ant-segmented-track-bg:color-mix\(in srgb, var\(--ant-color-text\)/);
    expect(seg).toContain("--ant-segmented-item-selected-bg:var(--ant-color-bg-container)");
    expect(seg).toContain("--ant-segmented-item-selected-color:var(--ant-color-primary)");
    expect(seg).toMatch(/--ant-box-shadow-tertiary:[^;]*var\(--ant-color-text\)/);
  });

  it("nests the thumb radius inside the track at both sizes", () => {
    renderInTheme();
    const seg = componentVars("segmented");
    const px = (name: string) => Number(seg.match(new RegExp(`--ant-${name}:(\\d+)px`))?.[1]);
    const padding = px("segmented-track-padding");
    expect(padding).toBeGreaterThan(0);
    expect(px("border-radius")).toBe(px("border-radius-sm") + padding); // md track = md thumb + padding
    expect(px("border-radius-sm")).toBe(px("border-radius-xs") + padding); // sm track = sm thumb + padding
  });
});
