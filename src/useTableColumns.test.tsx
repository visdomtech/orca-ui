// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ColumnDescriptor, TableColumnsStore } from "./tableColumns";
import { useTableColumns, type UseTableColumnsOptions } from "./useTableColumns";

const columns: ColumnDescriptor[] = [
  { id: "name", hideable: false },
  { id: "title" },
  { id: "location" },
  { id: "email", defaultHidden: true },
];
const DEFAULTS = ["name", "title", "location"];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeStore(overrides: Partial<TableColumnsStore> = {}): TableColumnsStore {
  return {
    key: "test",
    load: vi.fn(async () => null),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function setup(options: Partial<UseTableColumnsOptions> & { store: TableColumnsStore }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useTableColumns({ tableId: "roster", columns, ...options }), { wrapper });
  return { ...hook, client };
}

describe("useTableColumns", () => {
  it("shows the defaults and is not ready while loading", async () => {
    const load = deferred<string[] | null>();
    const { result } = setup({ store: fakeStore({ load: () => load.promise }) });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.ready).toBe(false);
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);

    await act(async () => load.resolve(["title", "email"]));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.configured).toBe(true);
    expect(result.current.visibleColumnIds).toEqual(["name", "title", "email"]);
  });

  it("is ready with the defaults when nothing is saved", async () => {
    const { result } = setup({ store: fakeStore() });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.configured).toBe(false);
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
  });

  it("is not ready after a failed load", async () => {
    const { result } = setup({ store: fakeStore({ load: vi.fn(async () => Promise.reject(new Error("500"))) }) });
    // The hook retries a failed load once, after about a second.
    await waitFor(() => expect(result.current.loadError).toBeTruthy(), { timeout: 3000 });
    expect(result.current.ready).toBe(false);
    expect(result.current.visibleColumnIds).toEqual(DEFAULTS);
  });

  it("stays ready with the loaded columns when a background refetch fails", async () => {
    let call = 0;
    const store = fakeStore({
      load: vi.fn(async () => {
        call += 1;
        if (call === 1) return ["name", "email"];
        throw new Error("offline");
      }),
    });
    const { result, client } = setup({ store });
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(() => client.refetchQueries().catch(() => undefined));
    // The hook retries once, after about a second.
    await waitFor(() => expect(call).toBe(3), { timeout: 3000 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(result.current.visibleColumnIds).toEqual(["name", "email"]);
    expect(result.current.ready).toBe(true);
    expect(result.current.loadError).toBeNull();
  });

  it("does not load, and is not ready, when disabled", () => {
    const store = fakeStore();
    const { result } = setup({ store, enabled: false });
    expect(store.load).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.ready).toBe(false);
  });

  it("saves the list resolved against the catalog and shows it without reloading", async () => {
    const store = fakeStore();
    const { result } = setup({ store });
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(() => result.current.save(["location", "gone"]));
    // "gone" is dropped and the required "name" goes back in at its catalog position.
    expect(store.save).toHaveBeenCalledWith("roster", ["name", "location"]);
    await waitFor(() => expect(result.current.visibleColumnIds).toEqual(["name", "location"]));
    expect(store.load).toHaveBeenCalledTimes(1);
  });

  it("leaves the shown columns alone when the save fails", async () => {
    const failure = Object.assign(new Error("HTTP 403"), { status: 403 });
    const store = fakeStore({ load: vi.fn(async () => ["name", "title"]), save: vi.fn(async () => Promise.reject(failure)) });
    const { result } = setup({ store });
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => {
      await expect(result.current.save(["name"])).rejects.toBe(failure);
    });
    await waitFor(() => expect(result.current.saveError).toBe(failure));
    expect(result.current.visibleColumnIds).toEqual(["name", "title"]);
  });

  it("loads again when a save made during the first load fails", async () => {
    let call = 0;
    const firstLoad = deferred<string[] | null>();
    const store = fakeStore({
      load: vi.fn(() => (++call === 1 ? firstLoad.promise : Promise.resolve(["name", "email"]))),
      save: vi.fn(async () => Promise.reject(new Error("HTTP 403"))),
    });
    const { result } = setup({ store });

    await act(async () => {
      await result.current.save(["name"]).catch(() => undefined);
    });
    firstLoad.resolve(["name", "title"]);

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.visibleColumnIds).toEqual(["name", "email"]);
  });

  it("does not let a load that starts during the save overwrite it", async () => {
    let call = 0;
    const slowRefetch = deferred<string[] | null>();
    const save = deferred<void>();
    const store = fakeStore({
      load: vi.fn(() => (++call === 1 ? Promise.resolve(["name", "title"]) : slowRefetch.promise)),
      save: vi.fn(() => save.promise),
    });
    const { result, client } = setup({ store });
    await waitFor(() => expect(result.current.ready).toBe(true));

    let saving!: Promise<void>;
    act(() => {
      saving = result.current.save(["name", "location"]);
    });
    act(() => void client.refetchQueries());
    await act(async () => {
      save.resolve();
      await saving;
    });
    await act(async () => slowRefetch.resolve(["name", "title"]));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(result.current.visibleColumnIds).toEqual(["name", "location"]);
  });

  it("does not let a load that was in flight during the save overwrite it", async () => {
    let call = 0;
    const slowRefetch = deferred<string[] | null>();
    const store = fakeStore({
      load: vi.fn(() => (++call === 1 ? Promise.resolve(["name", "title"]) : slowRefetch.promise)),
    });
    const { result, client } = setup({ store });
    await waitFor(() => expect(result.current.ready).toBe(true));

    // A refetch (e.g. on window focus) starts, then the admin saves before it returns.
    act(() => void client.refetchQueries());
    await act(() => result.current.save(["name", "location"]));
    await waitFor(() => expect(result.current.visibleColumnIds).toEqual(["name", "location"]));
    await act(async () => slowRefetch.resolve(["name", "title"]));
    // Let the stale result land, if it were going to.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(result.current.visibleColumnIds).toEqual(["name", "location"]);
  });
});
