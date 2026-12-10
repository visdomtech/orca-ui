// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { ConfigProvider } from "antd";
import { afterEach, describe, expect, it } from "vitest";

import { Button } from "./Button";

afterEach(cleanup);

const button = () => screen.getByRole("button", { name: "New goal" });

describe("Button", () => {
  it("gives the soft variant a brand tint and border mixed from the theme", () => {
    render(
      <ConfigProvider theme={{ token: { colorPrimary: "#3554E3", colorBgContainer: "#FFFFFF" } }}>
        <Button variant="soft">New goal</Button>
      </ConfigProvider>,
    );
    const style = button().style;
    expect(style.getPropertyValue("--ant-btn-bg-color").toLowerCase()).toContain("#3554e3 12%");
    expect(style.getPropertyValue("--ant-btn-border-color").toLowerCase()).toContain("#3554e3 34%");
    expect(style.getPropertyValue("--ant-btn-text-color").toLowerCase()).toContain("#3554e3 82%");
  });

  it("follows a custom antd prefix and keeps the caller's style", () => {
    render(
      <ConfigProvider prefixCls="orca">
        <Button variant="soft" style={{ width: 120 }}>
          New goal
        </Button>
      </ConfigProvider>,
    );
    const style = button().style;
    expect(style.getPropertyValue("--orca-btn-bg-color")).not.toBe("");
    expect(style.width).toBe("120px");
  });

  it("leaves the other variants to antd", () => {
    render(<Button variant="secondary">New goal</Button>);
    expect(button().style.getPropertyValue("--ant-btn-bg-color")).toBe("");
  });
});
