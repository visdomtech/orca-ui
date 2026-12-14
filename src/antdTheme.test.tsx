// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { theme as antdTheme, ConfigProvider, Input, Menu, Segmented, Switch, Tag, Tour } from "antd";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { Button } from "./Button";
import { orcaAntdLightTheme, orcaAntdTheme } from "./antdTheme";
import { themeCssVars } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";
import type { ColorMode } from "./theme/model";
import type { ReactNode } from "react";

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
      "DirectoryTree selected node": label("Tree", "directoryNodeSelectedColor"),
      "TreeSelect tick": label("TreeSelect", "colorWhite"),
      "Cascader tick": label("Cascader", "colorWhite"),
      "Calendar selected day": label("Calendar", "colorTextLightSolid"),
      "Tour type=primary text": label("Tour", "colorTextLightSolid"),
    };
    for (const [where, color] of Object.entries(labels)) {
      expect(contrast(color, global.colorPrimary), `${where} ${color}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("fills the hovered and pressed checked solid Radio from the theme's fill states", () => {
    const radio = components.Radio!;
    expect([radio.buttonSolidCheckedHoverBg, radio.buttonSolidCheckedActiveBg]).toEqual([
      vars["--orca-color-brand-hover"],
      vars["--orca-color-brand-active"],
    ]);
  });

  it("lets a nested provider's own primary colour through", () => {
    // A nested ConfigProvider inherits the algorithm; its seed must still win.
    const nested = antdTheme.getDesignToken({ ...config, token: { ...config.token, colorPrimary: "#D4380D" } });
    expect(nested.colorPrimary.toUpperCase()).not.toBe(brand);
  });

  it("reuses one brand algorithm per theme, so antd's token cache is hit", () => {
    const again = orcaAntdTheme(structuredClone(DEFAULT_THEME), mode);
    expect((again.algorithm as unknown[])[1]).toBe((config.algorithm as unknown[])[1]);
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

  it("fills hovered and pressed primary buttons from the theme, falling back to antd's brand states", () => {
    // antd's primary states follow the mode; a light literal under a dark
    // label would be unreadable where the theme variables are missing.
    for (const state of ["hover", "active"]) {
      expect(rule("primary")).toContain(
        `--ant-btn-solid-bg-color-${state}: var(--orca-color-brand-${state}, var(--ant-color-primary-${state}));`,
      );
    }
  });

  it("fills hovered and pressed danger buttons from the theme, with the light default as fallback", () => {
    // The danger label is dark in both modes, so the light shades stay readable.
    const light = themeCssVars(DEFAULT_THEME, "light");
    for (const state of ["hover", "active"]) {
      const name = `--orca-color-danger-${state}` as const;
      expect(rule("dangerous").toLowerCase()).toContain(`--ant-btn-solid-bg-color-${state}: var(${name}, ${light[name]});`);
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

describe("brand label stylesheet", () => {
  // antd colours these labels with tokens it also uses on non-brand fills
  // (unchecked Switch track, solid preset Tags), so styles.css sets them.
  const css = readFileSync(join(process.cwd(), "src", "styles.css"), "utf8");
  const rules = Array.from(css.matchAll(/([^{}]+)\{([^}]*)\}/g), ([, selector, body]) => ({
    selectors: selector.replace(/\/\*[\s\S]*?\*\/|@[^;]*;/g, "").split(",").map((s) => s.trim()).filter(Boolean),
    body,
  }));
  /** Declarations of every rule with a selector the element matches. */
  const declarationsFor = (el: Element) =>
    rules.filter((r) => r.selectors.some((s) => el.matches(s))).map((r) => r.body).join(";");

  it("writes brand-contrast on a checked Switch's label and leaves the unchecked one alone", () => {
    const { container } = render(
      <ConfigProvider theme={orcaAntdTheme(DEFAULT_THEME, "dark")}>
        <Switch checked checkedChildren="On" unCheckedChildren="Off" />
        <Switch checked={false} checkedChildren="On" unCheckedChildren="Off" />
      </ConfigProvider>,
    );
    const [on, off] = Array.from(container.querySelectorAll(".ant-switch"));
    const label = "color: var(--orca-color-brand-contrast, #FFFFFF)";
    expect(declarationsFor(on.querySelector(".ant-switch-inner-checked")!)).toContain(label);
    expect(declarationsFor(off.querySelector(".ant-switch-inner-unchecked")!)).not.toContain(label);
  });

  it("writes brand-contrast on a checked CheckableTag and fills its hover from the theme", () => {
    const { container } = render(
      <ConfigProvider theme={orcaAntdTheme(DEFAULT_THEME, "dark")}>
        <Tag.CheckableTag checked>On</Tag.CheckableTag>
        <Tag color="red" variant="solid">Solid</Tag>
      </ConfigProvider>,
    );
    const [checked, solid] = Array.from(container.querySelectorAll(".ant-tag"));
    const declarations = declarationsFor(checked);
    expect(declarations).toContain("color: var(--orca-color-brand-contrast, #FFFFFF)");
    expect(rules.some((r) => r.selectors.some((s) => s.endsWith(":hover")) && r.body.includes("--orca-color-brand-hover"))).toBe(true);
    expect(declarationsFor(solid)).toBe("");
  });

  it("matches the solid buttons antd renders", () => {
    const { container } = render(
      <ConfigProvider theme={orcaAntdLightTheme}>
        <Button variant="primary">Save</Button>
        <Button variant="danger">Delete</Button>
      </ConfigProvider>,
    );
    for (const button of Array.from(container.querySelectorAll("button"))) {
      expect(declarationsFor(button), button.textContent ?? "").toContain("--ant-btn-solid-bg-color-hover");
    }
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

describe.each<ColorMode>(["light", "dark"])("brand fills as drawn in %s mode", (mode) => {
  // Reads the colours jsdom computes with styles.css loaded, so a token that
  // antd also uses elsewhere, or a variable a nested antd element re-declares,
  // shows up as the colour the user sees.
  const stylesheet = readFileSync(join(process.cwd(), "src", "styles.css"), "utf8").replace(/@import[^;]*;/g, "");
  const label = themeCssVars(DEFAULT_THEME, mode)["--orca-color-brand-contrast"];
  const brandLabel = `rgb(${[1, 3, 5].map((i) => parseInt(label.slice(i, i + 2), 16)).join(", ")})`;

  const rgb = (css: string) => css.match(/[\d.]+/g)!.map(Number);
  /** Contrast of an element's text on the nearest background drawn behind it; both must be opaque. */
  const drawnContrast = (el: Element) => {
    const color = rgb(getComputedStyle(el).color);
    let bg: Element | null = el;
    while (bg && (getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)" || !getComputedStyle(bg).backgroundColor)) {
      bg = bg.parentElement;
    }
    if (!bg) throw new Error(`no background behind ${el.textContent}`);
    const fill = rgb(getComputedStyle(bg).backgroundColor);
    // A translucent colour would need compositing; these checks only use opaque ones.
    expect([color[3] ?? 1, fill[3] ?? 1], `alpha of ${el.textContent}`).toEqual([1, 1]);
    const hex = (c: number[]) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    return contrast(hex(color), hex(fill));
  };

  function renderInMode(children: ReactNode) {
    const style = document.createElement("style");
    style.textContent = stylesheet;
    style.dataset.orcaTest = "";
    document.head.append(style);
    for (const [name, value] of Object.entries(themeCssVars(DEFAULT_THEME, mode))) {
      document.documentElement.style.setProperty(name, value);
    }
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    render(<ConfigProvider theme={orcaAntdTheme(DEFAULT_THEME, mode)}>{children}</ConfigProvider>);
  }
  afterEach(() => {
    document.querySelectorAll("style[data-orca-test]").forEach((s) => s.remove());
    document.documentElement.removeAttribute("style");
  });

  it("keeps a disabled checkable tag looking disabled", () => {
    renderInMode(
      <>
        <Tag.CheckableTag checked>On</Tag.CheckableTag>
        <Tag.CheckableTag checked disabled>Locked</Tag.CheckableTag>
      </>,
    );
    const [on, locked] = Array.from(document.querySelectorAll(".ant-tag"));
    expect(getComputedStyle(on).color).toBe(brandLabel);
    expect(getComputedStyle(locked).color).not.toBe(brandLabel);
    // antd's disabled fill, not the brand.
    expect(getComputedStyle(locked).backgroundColor).not.toBe(getComputedStyle(on).backgroundColor);
  });

  it("keeps every selected Menu item and parent title readable", async () => {
    const items = [{ key: "p", label: "Parent", children: [{ key: "c", label: "Child" }] }, { key: "o", label: "Other" }];
    renderInMode(
      <>
        <Menu theme="dark" mode="inline" defaultOpenKeys={["p"]} selectedKeys={["c"]} items={items} />
        <Menu theme="dark" mode="horizontal" selectedKeys={["c"]} items={items} />
        <Menu theme="dark" mode="inline" selectedKeys={["o"]} items={items} />
        <Menu theme="dark" mode="vertical" openKeys={["p"]} forceSubMenuRender selectedKeys={["c"]} items={items} />
      </>,
    );
    await act(async () => {}); // lets the forced popup render
    const drawn = [
      ...document.querySelectorAll(".ant-menu-item-selected"),
      ...document.querySelectorAll(".ant-menu-submenu-selected > .ant-menu-submenu-title"),
    ];
    // Including the vertical menu's popup item.
    expect(document.querySelector(".ant-menu-submenu-popup.ant-menu-dark .ant-menu-item-selected")).not.toBeNull();
    expect(drawn.length).toBe(6);
    for (const el of drawn) {
      expect(drawnContrast(el), el.textContent ?? "").toBeGreaterThanOrEqual(4.5);
    }
  });

  it("leaves a light submenu inside a dark Menu as antd draws a light Menu", async () => {
    // getPopupContainer puts the light popup inside the dark menu's DOM.
    const items = [
      { key: "l", label: "Light", theme: "light" as const, children: [{ key: "lc", label: "Light child" }] },
      { key: "o", label: "Other" },
    ];
    renderInMode(
      <>
        <Menu theme="dark" mode="vertical" openKeys={["l"]} forceSubMenuRender selectedKeys={["lc"]} items={items} getPopupContainer={(node) => node.parentElement!} />
        <Menu theme="light" mode="inline" selectedKeys={["o"]} items={items} />
      </>,
    );
    await act(async () => {});
    const popupItem = document.querySelector(".ant-menu-dark .ant-menu-submenu-popup.ant-menu-light .ant-menu-item-selected")!;
    const lightItem = document.querySelector(".ant-menu-root.ant-menu-light .ant-menu-item-selected")!;
    expect(popupItem).not.toBeNull();
    expect(getComputedStyle(popupItem).color).toBe(getComputedStyle(lightItem).color);
  });

  it("keeps the primary Tour's Prev and Next buttons readable", () => {
    renderInMode(<Tour open current={1} type="primary" steps={[{ title: "A" }, { title: "B" }, { title: "C" }]} />);
    for (const cls of ["ant-tour-prev-btn", "ant-tour-next-btn"]) {
      const button = document.querySelector(`.${cls}`)!;
      expect(drawnContrast(button), cls).toBeGreaterThanOrEqual(4.5);
    }
  });
});
