// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { ConfigProvider } from "antd";
import type { CSSProperties } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { Button, type ButtonVariant } from "./Button";

afterEach(cleanup);

const injectedCss = () =>
  Array.from(document.querySelectorAll("style"))
    .map((s) => s.textContent ?? "")
    .join("\n");

const softVar = (el: HTMLElement, name: string, prefix = "ant") =>
  el.style.getPropertyValue(`--${prefix}-btn-${name}`);

describe("Button soft variant", () => {
  it("overrides the variables antd's button styles actually read", () => {
    render(<Button variant="soft">New goal</Button>);
    // If antd renames these, the overrides below silently stop working: fail loudly instead.
    const css = injectedCss();
    for (const name of ["bg-color", "bg-color-hover", "border-color", "border-color-hover", "text-color"]) {
      expect(css).toContain(`var(--ant-btn-${name})`);
    }
    const btn = screen.getByRole("button", { name: "New goal" });
    expect(softVar(btn, "bg-color")).toContain("color-mix(");
    expect(softVar(btn, "bg-color")).toContain("var(--ant-color-primary)");
    expect(softVar(btn, "border-color")).toContain("var(--ant-color-primary)");
    expect(softVar(btn, "text-color")).toContain("var(--ant-color-primary)");
    // Tint, border and text are distinct steps, not one colour.
    const steps = ["bg-color", "border-color", "text-color"].map((n) => softVar(btn, n));
    expect(new Set(steps).size).toBe(3);
    expect(btn.style.fontWeight).toBe("600");
  });

  it("follows a custom antd prefix", () => {
    render(
      <ConfigProvider prefixCls="orca">
        <Button variant="soft">New goal</Button>
      </ConfigProvider>,
    );
    expect(injectedCss()).toContain("var(--orca-btn-bg-color)");
    const btn = screen.getByRole("button", { name: "New goal" });
    expect(softVar(btn, "bg-color", "orca")).toContain("var(--orca-color-primary)");
    expect(softVar(btn, "bg-color")).toBe("");
  });

  it("keeps the soft look on links, disabled and loading buttons", () => {
    render(
      <>
        <Button variant="soft" href="/goals">
          Open goals
        </Button>
        <Button variant="soft" disabled>
          Disabled
        </Button>
        <Button variant="soft" loading>
          Saving
        </Button>
      </>,
    );
    const link = screen.getByRole("link", { name: "Open goals" });
    expect(softVar(link, "bg-color")).toContain("color-mix(");

    const disabled = screen.getByRole("button", { name: "Disabled" });
    expect((disabled as HTMLButtonElement).disabled).toBe(true);
    // antd's disabled rule still applies: it targets the filled variant class.
    expect(disabled.className).toContain("ant-btn-variant-filled");

    const loading = screen.getByRole("button", { name: /Saving/ });
    expect(loading.className).toContain("ant-btn-loading");
    expect(softVar(loading, "bg-color")).toContain("color-mix(");
  });

  it("lets the caller's style win over the soft values", () => {
    render(
      <Button variant="soft" style={{ "--ant-btn-bg-color": "red", width: 120 } as CSSProperties}>
        New goal
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "New goal" });
    expect(softVar(btn, "bg-color")).toBe("red");
    expect(softVar(btn, "border-color")).toContain("color-mix(");
    expect(btn.style.width).toBe("120px");
  });
});

describe("Button other variants", () => {
  it.each<ButtonVariant>(["primary", "secondary", "ghost", "danger", "link"])(
    "%s sets no button variables and passes the caller's style through",
    (variant) => {
      render(
        <Button variant={variant} style={{ width: 120 }}>
          Go
        </Button>,
      );
      const btn = screen.getByRole("button", { name: "Go" });
      expect(btn.getAttribute("style")).not.toContain("--ant-btn-");
      expect(btn.style.width).toBe("120px");
    },
  );
});
