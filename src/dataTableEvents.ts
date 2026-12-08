import type { SortOrder } from "antd/es/table/interface";

import type { SortState } from "./DataTable";

/** The parts of an antd sorter that DataTable reads. */
export interface TableSorterLike {
  columnKey?: unknown;
  order?: SortOrder;
}

/**
 * Turns antd Table's onChange into DataTable's onSortChange argument.
 *
 * antd calls onChange for page and filter changes too, and passes the current
 * sorter each time. Only `action === "sort"` is a sort change; anything else
 * returns undefined so the caller leaves the sort alone. Otherwise a parent
 * that resets its page on sort (the usual pattern) would undo every page click.
 */
export function sortFromTableChange(
  sorter: TableSorterLike | TableSorterLike[],
  action: string | undefined
): SortState | null | undefined {
  if (action !== "sort") return undefined;
  const s = Array.isArray(sorter) ? sorter[0] : sorter;
  if (!s || !s.columnKey || !s.order) return null;
  return { id: String(s.columnKey), direction: s.order === "ascend" ? "asc" : "desc" };
}
