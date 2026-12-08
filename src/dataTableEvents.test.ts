import { describe, expect, it } from "vitest";

import { sortFromTableChange } from "./dataTableEvents";

describe("sortFromTableChange", () => {
  it("ignores page changes, which antd reports with the current sorter", () => {
    expect(sortFromTableChange({ columnKey: "name", order: "ascend" }, "paginate")).toBeUndefined();
  });

  it("ignores filter changes", () => {
    expect(sortFromTableChange({ columnKey: "name", order: "ascend" }, "filter")).toBeUndefined();
  });

  it("maps a header click to a sort state", () => {
    expect(sortFromTableChange({ columnKey: "title", order: "descend" }, "sort")).toEqual({
      id: "title",
      direction: "desc",
    });
    expect(sortFromTableChange({ columnKey: "title", order: "ascend" }, "sort")).toEqual({
      id: "title",
      direction: "asc",
    });
  });

  it("returns null when the sort is cleared", () => {
    expect(sortFromTableChange({ columnKey: "title", order: null }, "sort")).toBeNull();
    expect(sortFromTableChange({}, "sort")).toBeNull();
  });

  it("uses the first sorter of a multi-column sort", () => {
    expect(
      sortFromTableChange(
        [
          { columnKey: "department", order: "ascend" },
          { columnKey: "name", order: "descend" },
        ],
        "sort"
      )
    ).toEqual({ id: "department", direction: "asc" });
  });
});
