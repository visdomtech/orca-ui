// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { theme as antdTheme, ConfigProvider, Input, Segmented } from "antd";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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

/** WCAG contrast ratio of two #RGB or #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (color: string) => {
    const hex = color.length === 4 ? "#" + [...color.slice(1)].map((c) => c + c).join("") : color;
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each<ColorMode>(["light", "dark"])("orcaAntdTheme brand colours in %s mode", (mode) => {
  const config = orcaAntdTheme(DEFAULT_THEME, mode);
  const global = antdTheme.getDesignToken(config);
  const components = config.components!;
  const vars = themeCssVars(DEFAULT_THEME, mode);
  const { brand, surface } = DEFAULT_THEME.palettes[mode];

  it("gives antd the theme's brand for primary and link colours", () => {
    // antd's dark algorithm would otherwise remap the seed (#8696F2 to #7583D1).
    expect([global.colorPrimary, global.colorLink].map((c) => c.toUpperCase())).toEqual([brand, brand]);
  });

  it("keeps brand text readable on the surface at rest, on hover and when pressed", () => {
    const states = {
      colorPrimaryText: global.colorPrimaryText,
      colorPrimaryTextHover: global.colorPrimaryTextHover,
      colorPrimaryTextActive: global.colorPrimaryTextActive,
      colorLink: global.colorLink,
      colorLinkHover: global.colorLinkHover,
      colorLinkActive: global.colorLinkActive,
    };
    for (const [name, color] of Object.entries(states)) {
      expect(contrast(color, surface), `${name} ${color}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps AA contrast for solid button labels at rest, on hover and when pressed", () => {
    const button = components.Button!;
    const primary = [global.colorPrimary, vars["--orca-color-brand-hover"], vars["--orca-color-brand-active"]];
    const danger = [button.colorError, vars["--orca-color-danger-hover"], vars["--orca-color-danger-active"]];
    for (const fill of primary) expect(contrast(String(button.primaryColor), String(fill)), `${fill}`).toBeGreaterThanOrEqual(4.5);
    for (const fill of danger) expect(contrast(String(button.dangerColor), String(fill)), `${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it("writes readable labels where antd draws on the brand fill", () => {
    const label = (component: keyof typeof components, token: string) =>
      String((components[component] as Record<string, unknown> | undefined)?.[token] ?? global[token as keyof typeof global]);
    const labels = {
      "DatePicker selected day": label("DatePicker", "colorTextLightSolid"),
      "Steps current number": label("Steps", "colorTextLightSolid"),
      "Checkbox tick": label("Checkbox", "colorWhite"),
      "Radio solid button": label("Radio", "buttonSolidCheckedColor"),
      "Radio dot": label("Radio", "colorWhite"),
      "Tree checkbox tick": label("Tree", "colorWhite"),
    };
    for (const [where, color] of Object.entries(labels)) {
      expect(contrast(color, global.colorPrimary), `${where} ${color}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("orcaAntdLightTheme outlined danger Button", () => {
  it("keeps antd's readable pressed text instead of the solid fill's lighter shade", () => {
    // Outlined, dashed, text and link buttons colour their text with colorErrorHover and
    // colorErrorActive; the solid fill's states come from the stylesheet instead.
    const config = orcaAntdTheme(DEFAULT_THEME, "light");
    const pressed = config.components!.Button!.colorErrorActive ?? antdTheme.getDesignToken(config).colorErrorActive;
    expect(contrast(pressed, DEFAULT_THEME.palettes.light.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("solid Button stylesheet", () => {
  const css = readFileSync(join(process.cwd(), "src", "styles.css"), "utf8");
  const rule = (color: string) =>
    css.match(new RegExp(`\\.ant-btn\\.ant-btn-color-${color}\\.ant-btn-variant-solid\\s*\\{([^}]*)\\}`))?.[1] ?? "";

  it.each([
    ["primary", "brand"],
    ["dangerous", "danger"],
  ])("fills hovered and pressed %s buttons from the theme, with the light default as fallback", (color, tone) => {
    const light = themeCssVars(DEFAULT_THEME, "light");
    for (const state of ["hover", "active"]) {
      const name = `--orca-color-${tone}-${state}` as const;
      expect(rule(color).toLowerCase()).toContain(`--ant-btn-solid-bg-color-${state}: var(${name}, ${light[name]});`);
    }
  });

  it("overrides the variable antd declares for solid buttons, with a stronger selector", () => {
    render(
      <ConfigProvider theme={orcaAntdLightTheme}>
        <Button variant="primary">Save</Button>
      </ConfigProvider>,
    );
    // antd: `:where(…).ant-btn.ant-btn-variant-solid` (two classes); ours names three.
    const solid = Array.from(document.querySelectorAll("style"), (s) => s.textContent ?? "")
      .join("\n")
      .match(/\)\.ant-btn\.ant-btn-variant-solid\{([^}]*)\}/)?.[1];
    expect(solid).toContain("--ant-btn-solid-bg-color-hover:var(--ant-btn-color-hover)");
    expect(solid).toContain("--ant-btn-solid-bg-color-active:var(--ant-btn-color-active)");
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
