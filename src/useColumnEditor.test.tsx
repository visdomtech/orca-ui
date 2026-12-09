// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useColumnEditor, type UseColumnEditorOptions } from "./useColumnEditor";

const DEFAULTS = ["name", "title", "location"];
const SAVED = ["name", "email"];

function setup(initial: Partial<UseColumnEditorOptions> = {}) {
  const onSave = initial.onSave ?? vi.fn(async () => undefined);
  const props: UseColumnEditorOptions = { value: DEFAULTS, defaultValue: DEFAULTS, ...initial, onSave };
  const hook = renderHook((p: UseColumnEditorOptions) => useColumnEditor(p), { initialProps: props });
  const rerender = (next: Partial<UseColumnEditorOptions>) => hook.rerender({ ...props, ...next });
  return { ...hook, onSave, rerender };
}

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useColumnEditor", () => {
  it("starts editing with a copy of the shown columns", () => {
    const { result } = setup();
    expect(result.current.editing).toBe(false);
    act(() => result.current.start());
    expect(result.current.editing).toBe(true);
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
  });

  it("ignores setDraft outside edit mode", () => {
    const { result } = setup();
    act(() => result.current.setDraft(["name"]));
    expect(result.current.editing).toBe(false);
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
  });

  it("does not save when Done is pressed without changes", async () => {
    const { result, onSave } = setup();
    act(() => result.current.start());
    await act(() => result.current.done());
    expect(onSave).not.toHaveBeenCalled();
    expect(result.current.editing).toBe(false);
  });

  it("saves a changed draft on Done and leaves edit mode", async () => {
    const { result, onSave } = setup();
    act(() => result.current.start());
    act(() => result.current.setDraft(["title", "name"]));
    await act(() => result.current.done());
    expect(onSave).toHaveBeenCalledWith(["title", "name"]);
    expect(result.current.editing).toBe(false);
    expect(result.current.saving).toBe(false);
  });

  it("stays in edit mode with the error when the save fails, and clears it on the next edit", async () => {
    const failure = Object.assign(new Error("HTTP 403"), { status: 403 });
    const { result } = setup({ onSave: vi.fn(async () => Promise.reject(failure)) });
    act(() => result.current.start());
    act(() => result.current.setDraft(["name"]));
    await act(() => result.current.done());
    expect(result.current.editing).toBe(true);
    expect(result.current.error).toBe(failure);
    expect(result.current.saving).toBe(false);
    expect(result.current.visibleColumnIds).toEqual(["name"]);

    act(() => result.current.setDraft(["name", "title"]));
    expect(result.current.error).toBeNull();
  });

  it("turns an undefined rejection into an Error", async () => {
    const { result } = setup({ onSave: vi.fn(async () => Promise.reject(undefined)) });
    act(() => result.current.start());
    act(() => result.current.setDraft(["name"]));
    await act(() => result.current.done());
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it("Cancel drops the draft and the error", async () => {
    const { result } = setup({ onSave: vi.fn(async () => Promise.reject(new Error("no"))) });
    act(() => result.current.start());
    act(() => result.current.setDraft(["name"]));
    await act(() => result.current.done());
    act(() => result.current.cancel());
    expect(result.current.editing).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
  });

  it("Reset puts the defaults in the draft; canReset follows the draft", () => {
    const { result } = setup({ value: SAVED });
    expect(result.current.canReset).toBe(false);
    act(() => result.current.start());
    expect(result.current.canReset).toBe(true);
    act(() => result.current.reset());
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
    expect(result.current.canReset).toBe(false);
  });

  it("Reset does nothing without a defaultValue", () => {
    const { result } = setup({ value: SAVED, defaultValue: undefined });
    act(() => result.current.start());
    act(() => result.current.reset());
    expect(result.current.visibleColumnIds).toEqual(SAVED);
  });

  it("does not start while disabled", () => {
    const { result, rerender } = setup({ disabled: true });
    act(() => result.current.start());
    expect(result.current.editing).toBe(false);
    rerender({ disabled: false });
    act(() => result.current.start());
    expect(result.current.editing).toBe(true);
  });

  describe("when the shown columns change during an edit", () => {
    it("follows them while the draft is untouched, so Done does not overwrite them", async () => {
      // Started while the saved configuration was still loading (value = defaults).
      const { result, onSave, rerender } = setup({ value: DEFAULTS });
      act(() => result.current.start());
      rerender({ value: SAVED });
      expect(result.current.visibleColumnIds).toEqual(SAVED);
      await act(() => result.current.done());
      expect(onSave).not.toHaveBeenCalled();
      expect(result.current.editing).toBe(false);
    });

    it("keeps an edited draft and saves it on Done", async () => {
      const { result, onSave, rerender } = setup({ value: DEFAULTS });
      act(() => result.current.start());
      act(() => result.current.setDraft(["name", "location"]));
      rerender({ value: SAVED });
      expect(result.current.visibleColumnIds).toEqual(["name", "location"]);
      await act(() => result.current.done());
      expect(onSave).toHaveBeenCalledWith(["name", "location"]);
    });

    it("ignores a new array with the same ids", async () => {
      const { result, onSave, rerender } = setup({ value: SAVED });
      act(() => result.current.start());
      rerender({ value: [...SAVED] });
      await act(() => result.current.done());
      expect(onSave).not.toHaveBeenCalled();
    });
  });

  it("ignores edits while a save is in flight", async () => {
    const pending = deferred();
    const onSave = vi.fn(() => pending.promise);
    const { result } = setup({ onSave });
    act(() => result.current.start());
    act(() => result.current.setDraft(["name", "title"]));

    let done!: Promise<void>;
    act(() => {
      done = result.current.done();
    });
    expect(result.current.saving).toBe(true);
    act(() => result.current.setDraft(["name"]));
    expect(result.current.visibleColumnIds).toEqual(["name", "title"]);
    act(() => result.current.cancel());
    expect(result.current.editing).toBe(true);
    await act(() => result.current.done());

    await act(async () => {
      pending.resolve();
      await done;
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(["name", "title"]);
    expect(result.current.editing).toBe(false);
  });
});
