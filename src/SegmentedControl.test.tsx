// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SegmentedControl, type SegmentedControlProps } from "./SegmentedControl";

afterEach(cleanup);

const OPTIONS = [
  { value: "open", label: "Open", count: 12 },
  { value: "review", label: "Review", count: 3 },
  { value: "done", label: "Done", count: 48, disabled: true },
];

const BRAND = "var(--ant-color-primary)";

function control(props: Partial<SegmentedControlProps> = {}) {
  return (
    <SegmentedControl aria-label="Status" value="open" onChange={vi.fn()} options={OPTIONS} {...props} />
  );
}

const root = () => document.querySelector<HTMLElement>(".ant-segmented")!;

describe("SegmentedControl", () => {
  it("reports the picked option, but not the selected or a disabled one", () => {
    const onChange = vi.fn();
    render(control({ onChange }));
    fireEvent.click(screen.getByText("Open"));
    fireEvent.click(screen.getByText("Done"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Review"));
    expect(onChange).toHaveBeenCalledWith("review");
  });

  it("tints the selected count with the brand and fades a disabled one", () => {
    render(control());
    expect(screen.getByText("12").style.color).toBe(BRAND);
    expect(screen.getByText("12").style.background).toContain("color-mix(");
    expect(screen.getByText("3").style.color).not.toBe(BRAND);
    expect(screen.getByText("48").style.opacity).toBe("0.5");
    expect(screen.getByText("3").style.opacity).toBe("1");
  });

  it("moves the tint when the parent changes the value", () => {
    const { rerender } = render(control());
    rerender(control({ value: "review" }));
    expect(screen.getByText("3").style.color).toBe(BRAND);
    expect(screen.getByText("12").style.color).not.toBe(BRAND);
  });

  it("still shows a count of zero", () => {
    render(control({ options: [{ value: "open", label: "Open", count: 0 }] }));
    expect(screen.getByText("0")).toBeTruthy();
  });

  it("draws a hairline track border from the theme", () => {
    render(control());
    expect(root().style.boxShadow).toContain("inset 0 0 0 1px");
    expect(root().style.boxShadow).toContain("var(--ant-color-border-secondary)");
  });

  it("supports the small and full-width layouts", () => {
    render(control({ size: "sm", fullWidth: true }));
    expect(root().className).toContain("ant-segmented-sm");
    expect(root().className).toContain("ant-segmented-block");
    expect(screen.getByText("Open").closest("span")?.style.fontSize).toBe("13px");
  });

  it("uses the surrounding theme instead of injecting its own per instance", () => {
    render(
      <>
        {control()}
        {control({ "aria-label": "Other" })}
      </>,
    );
    const [a, b] = Array.from(document.querySelectorAll<HTMLElement>(".ant-segmented"));
    const cssVarClass = (el: HTMLElement) => Array.from(el.classList).find((c) => c.startsWith("css-var-"));
    expect(cssVarClass(a)).toBeDefined();
    expect(cssVarClass(a)).toBe(cssVarClass(b));
  });
});
