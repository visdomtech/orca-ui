// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { MeatballMenu } from "./Menu";

beforeAll(() => {
  // antd's Dropdown measures itself with ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});
afterEach(cleanup);

const ITEMS = [
  { id: "edit", label: "Edit" },
  { id: "delete", label: "Delete" },
];
const trigger = () => screen.getByRole("button", { name: "More actions" });

describe("MeatballMenu", () => {
  it("opens and reports the picked item", async () => {
    const onSelect = vi.fn();
    render(<MeatballMenu items={ITEMS} onSelect={onSelect} />);
    fireEvent.click(trigger());
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onSelect).toHaveBeenCalledWith("delete");
  });

  it("doesn't open when disabled", () => {
    render(<MeatballMenu items={ITEMS} onSelect={() => undefined} disabled />);
    expect((trigger() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(trigger());
    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("puts focus back on its button, without scrolling, when an item is chosen from the keyboard", async () => {
    const onSelect = vi.fn();
    render(<MeatballMenu items={ITEMS} onSelect={onSelect} />);
    trigger().focus();
    fireEvent.click(trigger());
    // antd focuses the menu a few animation frames after it opens.
    await waitFor(() => expect(document.activeElement?.closest('[role="menu"]')).toBeTruthy());
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown", keyCode: 40 });
    await waitFor(() => expect(screen.getAllByRole("menuitem")).toContain(document.activeElement));
    const focus = vi.spyOn(trigger(), "focus");
    fireEvent.click(document.activeElement!);
    expect(onSelect).toHaveBeenCalledWith("edit");
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(trigger());
  });
});
