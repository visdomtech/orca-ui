// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { ConfigProvider } from "antd";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { orcaAntdTheme } from "./antdTheme";
import { FilterBar } from "./FilterBar";
import { NotificationsTray } from "./NotificationsTray";
import { contrastOn } from "./theme/css";
import { DEFAULT_THEME } from "./theme/default";

afterEach(cleanup);

// White on the default dark brand (#8696F2) is 2.7:1; the count uses the brand's label colour.
const darkLabel = contrastOn(DEFAULT_THEME.palettes.dark.brand);

function inDarkTheme(node: ReactNode) {
  return render(<ConfigProvider theme={orcaAntdTheme(DEFAULT_THEME, "dark")}>{node}</ConfigProvider>);
}

describe("count badges on the brand fill in dark mode", () => {
  it("NotificationsTray writes the unread count in the brand's label colour", () => {
    inDarkTheme(
      <NotificationsTray
        items={[{ id: "1", title: "Review due", at: "2026-12-01" }]}
        onDismiss={() => {}}
        onMarkRead={() => {}}
      />,
    );
    expect(screen.getByText("1").style.color).toBe(rgb(darkLabel));
  });

  it("FilterBar writes the active filter count in the brand's label colour", () => {
    inDarkTheme(
      <FilterBar
        filters={[{ kind: "multiselect", id: "team", label: "Team", options: [{ value: "a", label: "A" }] }]}
        value={{ team: ["a"] }}
        onChange={() => {}}
        showActiveChips={false}
      />,
    );
    expect(screen.getByText("1").style.color).toBe(rgb(darkLabel));
  });
});

/** jsdom reports inline colours as rgb(). */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
