// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfigProvider } from "antd";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SegmentedControl } from "./SegmentedControl";

afterEach(cleanup);

const OPTIONS = [
  { value: "open", label: "Open", count: 12 },
  { value: "review", label: "Review", count: 3 },
  { value: "done", label: "Done", count: 48, disabled: true },
];

function renderControl(onChange = vi.fn()) {
  render(
    <ConfigProvider theme={{ token: { colorPrimary: "#3554E3" } }}>
      <SegmentedControl aria-label="Status" value="open" onChange={onChange} options={OPTIONS} />
    </ConfigProvider>,
  );
  return onChange;
}

describe("SegmentedControl", () => {
  it("reports the picked option", () => {
    const onChange = renderControl();
    fireEvent.click(screen.getByText("Review"));
    expect(onChange).toHaveBeenCalledWith("review");
  });

  it("does not pick a disabled option", () => {
    const onChange = renderControl();
    fireEvent.click(screen.getByText("Done"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("tints the selected option's count with the brand and fades a disabled one", () => {
    renderControl();
    expect(screen.getByText("12").style.color.toLowerCase()).toMatch(/#3554e3|rgb\(53, 84, 227\)/);
    expect(screen.getByText("3").style.color.toLowerCase()).not.toMatch(/#3554e3|rgb\(53, 84, 227\)/);
    expect(screen.getByText("48").style.opacity).toBe("0.5");
  });
});
