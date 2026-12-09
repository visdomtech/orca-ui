import { describe, expect, it, vi } from "vitest";

import {
  canRemoveColumn,
  defaultColumnIds,
  memoryTableColumnsStore,
  moveColumnId,
  resolveColumnIds,
  sameColumnIds,
  shiftColumnId,
  workspaceTableColumnsStore,
  type ColumnDescriptor,
} from "./tableColumns";

const catalog: ColumnDescriptor[] = [
  { id: "name", hideable: false },
  { id: "title" },
  { id: "department" },
  { id: "costCenter", defaultHidden: true },
  { id: "email", defaultHidden: true },
  { id: "startDate" },
];

describe("defaultColumnIds", () => {
  it("shows every column not marked defaultHidden, in catalog order", () => {
    expect(defaultColumnIds(catalog)).toEqual(["name", "title", "department", "startDate"]);
  });

  it("never hides a required column, even if marked defaultHidden", () => {
    expect(defaultColumnIds([{ id: "a", hideable: false, defaultHidden: true }])).toEqual(["a"]);
  });
});

describe("resolveColumnIds", () => {
  it("falls back to the defaults when nothing is saved", () => {
    expect(resolveColumnIds(catalog, null)).toEqual(defaultColumnIds(catalog));
    expect(resolveColumnIds(catalog, undefined)).toEqual(defaultColumnIds(catalog));
  });

  it("keeps the saved order and added columns", () => {
    expect(resolveColumnIds(catalog, ["name", "costCenter", "title"])).toEqual(["name", "costCenter", "title"]);
  });

  it("drops ids the catalog no longer has, and duplicates", () => {
    expect(resolveColumnIds(catalog, ["name", "gone", "title", "title"])).toEqual(["name", "title"]);
  });

  it("puts a missing required column back at its catalog position", () => {
    expect(resolveColumnIds(catalog, ["title", "startDate"])).toEqual(["name", "title", "startDate"]);
    const tail: ColumnDescriptor[] = [{ id: "a" }, { id: "b" }, { id: "z", hideable: false }];
    expect(resolveColumnIds(tail, ["b", "a"])).toEqual(["b", "a", "z"]);
  });

  it("leaves columns added to the catalog after saving hidden", () => {
    expect(resolveColumnIds([...catalog, { id: "fte" }], ["name", "title"])).toEqual(["name", "title"]);
  });

  it("falls back to the defaults when no saved id is in the catalog any more", () => {
    expect(resolveColumnIds(catalog, [])).toEqual(defaultColumnIds(catalog));
    expect(resolveColumnIds(catalog, ["gone", "renamed"])).toEqual(defaultColumnIds(catalog));
    const noRequired: ColumnDescriptor[] = [{ id: "a" }, { id: "b", defaultHidden: true }];
    expect(resolveColumnIds(noRequired, ["gone"])).toEqual(["a"]);
  });
});

describe("sameColumnIds", () => {
  it("compares order as well as membership", () => {
    expect(sameColumnIds(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameColumnIds(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameColumnIds(["a"], ["a", "b"])).toBe(false);
  });
});

describe("workspaceTableColumnsStore", () => {
  it("reads and writes one workspace document per table under the app's namespace", async () => {
    const post = vi.fn().mockResolvedValueOnce({ columns: ["name", 7, "title"] }).mockResolvedValueOnce(undefined);
    const store = workspaceTableColumnsStore({ post }, "apps/org-chart");

    expect(await store.load("roster")).toEqual(["name", "title"]);
    expect(post).toHaveBeenNthCalledWith(1, "/orcaagents/db/workspace/doc/read", {
      docId: "apps/org-chart/tableColumns/roster",
    });

    await store.save("roster", ["name"]);
    expect(post).toHaveBeenNthCalledWith(2, "/orcaagents/db/workspace/doc/write", {
      docId: "apps/org-chart/tableColumns/roster",
      data: { columns: ["name"], updatedAt: expect.any(String) },
    });
  });

  it("treats a missing document as never configured", async () => {
    const post = vi.fn().mockRejectedValue(Object.assign(new Error("document not found"), { status: 404 }));
    expect(await workspaceTableColumnsStore({ post }, "apps/x").load("roster")).toBeNull();
  });

  it("surfaces other read failures", async () => {
    const post = vi.fn().mockRejectedValue(Object.assign(new Error("boom"), { status: 500 }));
    await expect(workspaceTableColumnsStore({ post }, "apps/x").load("roster")).rejects.toThrow("boom");
  });

  it("rejects a document base that is not a document path, and unsafe table ids", async () => {
    const post = vi.fn();
    expect(() => workspaceTableColumnsStore({ post }, "apps")).toThrow();
    await expect(workspaceTableColumnsStore({ post }, "apps/x").load("a/b")).rejects.toThrow();
    expect(post).not.toHaveBeenCalled();
  });

  it("gives each app its own cache key", () => {
    const post = vi.fn();
    expect(workspaceTableColumnsStore({ post }, "apps/a").key).not.toBe(workspaceTableColumnsStore({ post }, "apps/b").key);
  });
});

describe("memoryTableColumnsStore", () => {
  it("returns null until saved, then a copy of the saved list", async () => {
    const store = memoryTableColumnsStore();
    expect(await store.load("roster")).toBeNull();
    const ids = ["name", "title"];
    await store.save("roster", ids);
    ids.push("mutated");
    expect(await store.load("roster")).toEqual(["name", "title"]);
  });
});

describe("column editing helpers", () => {
  const ids = ["name", "title", "department", "email"];

  it("moves a column before or after another", () => {
    expect(moveColumnId(ids, "email", "title")).toEqual(["name", "email", "title", "department"]);
    expect(moveColumnId(ids, "name", "department", "after")).toEqual(["title", "department", "name", "email"]);
    expect(moveColumnId(ids, "title", "email", "after")).toEqual(["name", "department", "email", "title"]);
  });

  it("leaves the list alone for a self-drop or unknown ids", () => {
    expect(moveColumnId(ids, "title", "title")).toEqual(ids);
    expect(moveColumnId(ids, "missing", "title")).toEqual(ids);
    expect(moveColumnId(ids, "title", "missing")).toEqual(ids);
  });

  it("shifts a column one place and stops at the ends", () => {
    expect(shiftColumnId(ids, "title", 1)).toEqual(["name", "department", "title", "email"]);
    expect(shiftColumnId(ids, "title", -1)).toEqual(["title", "name", "department", "email"]);
    expect(shiftColumnId(ids, "name", -1)).toEqual(ids);
    expect(shiftColumnId(ids, "email", 1)).toEqual(ids);
  });

  it("only removes shown, hideable columns and never the last one", () => {
    expect(canRemoveColumn(catalog, ids, "title")).toBe(true);
    expect(canRemoveColumn(catalog, ids, "name")).toBe(false);
    expect(canRemoveColumn(catalog, ["name", "title"], "location")).toBe(false);
    expect(canRemoveColumn(catalog, ["title"], "title")).toBe(false);
  });
});
