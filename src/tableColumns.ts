// Column configuration for DataTable: which columns a table shows, in what
// order, and where that choice is kept. Pure helpers plus small store adapters;
// no React here so the rules are unit-testable on their own.

import type { HttpClient } from "./UsersAccess";

/** The parts of a column the column rules look at. DataTableColumn fits it. */
export interface ColumnDescriptor {
  id: string;
  /** false: always shown, cannot be hidden (e.g. the row's name). Default true. */
  hideable?: boolean;
  /** true: offered in the column editor but not shown until someone adds it. */
  defaultHidden?: boolean;
}

/** The columns a table shows before anyone has configured it, in catalog order. */
export function defaultColumnIds(columns: readonly ColumnDescriptor[]): string[] {
  return columns.filter((c) => !c.defaultHidden || c.hideable === false).map((c) => c.id);
}

/**
 * The columns to show, in order, for a saved configuration.
 *
 * - `saved` null/undefined (never configured): the catalog defaults.
 * - Ids the catalog no longer has (a removed field) are dropped; duplicates
 *   keep their first position. A saved list none of whose ids is in the
 *   catalog any more (e.g. every column was renamed) falls back to the
 *   defaults rather than showing a table without columns.
 * - Columns marked `hideable: false` are always shown: when a saved list lacks
 *   one, it goes back in at its catalog position relative to the others.
 * - Columns the catalog gained after the configuration was saved stay hidden
 *   until someone adds them.
 */
export function resolveColumnIds(
  columns: readonly ColumnDescriptor[],
  saved: readonly string[] | null | undefined,
): string[] {
  if (!saved) return defaultColumnIds(columns);
  const position = new Map(columns.map((c, index) => [c.id, index]));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of saved) {
    if (position.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  if (out.length === 0) return defaultColumnIds(columns);
  columns.forEach((column, index) => {
    if (column.hideable !== false || seen.has(column.id)) return;
    const before = out.findIndex((id) => (position.get(id) ?? 0) > index);
    out.splice(before === -1 ? out.length : before, 0, column.id);
    seen.add(column.id);
  });
  return out;
}

/** Same ids in the same order. */
export function sameColumnIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

// ─── editing ─────────────────────────────────────────────────────────────────

/**
 * Moves `id` next to `targetId`: before it, or after it with `side: "after"`.
 * Unknown ids, or dropping a column on itself, return the list unchanged.
 */
export function moveColumnId(
  ids: readonly string[],
  id: string,
  targetId: string,
  side: "before" | "after" = "before",
): string[] {
  if (id === targetId || !ids.includes(id) || !ids.includes(targetId)) return [...ids];
  const rest = ids.filter((x) => x !== id);
  const at = rest.indexOf(targetId) + (side === "after" ? 1 : 0);
  rest.splice(at, 0, id);
  return rest;
}

/** Moves `id` one place left (-1) or right (+1); stays put at either end. */
export function shiftColumnId(ids: readonly string[], id: string, step: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from === -1 || to < 0 || to >= ids.length) return [...ids];
  const out = [...ids];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

/**
 * Whether `id` may be removed from `ids`: it must be shown, hideable, and not
 * the last column left.
 */
export function canRemoveColumn(
  columns: readonly ColumnDescriptor[],
  ids: readonly string[],
  id: string,
): boolean {
  if (!ids.includes(id) || ids.length <= 1) return false;
  return columns.find((c) => c.id === id)?.hideable !== false;
}

// ─── stores ──────────────────────────────────────────────────────────────────

/** Where a table's column configuration lives. `null` from load = never configured. */
export interface TableColumnsStore {
  /** Distinguishes stores in query caches (e.g. the document base path). */
  readonly key: string;
  load(tableId: string): Promise<string[] | null>;
  save(tableId: string, columnIds: string[]): Promise<void>;
}

/** The shape written to the workspace document. */
export interface TableColumnsDoc {
  columns: string[];
  updatedAt: string;
}

const TABLE_ID = /^[A-Za-z0-9_-]+$/;

function checkTableId(tableId: string): void {
  if (!TABLE_ID.test(tableId)) {
    throw new Error(`Invalid table id "${tableId}": use letters, digits, "-" or "_"`);
  }
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { status?: unknown }).status === 404;
}

/**
 * Column configuration kept as workspace documents, one per table, at
 * `<docBase>/tableColumns/<tableId>`. `docBase` is the app's own document
 * namespace (an even-segment Firestore path such as `apps/<appName>`), so each
 * sub-app keeps its configuration to itself.
 *
 * Everyone in the workspace reads the same configuration; the backend lets
 * only workspace admins (SYSTEM_ADMIN / CUSTOMER_ADMIN) write it, so a save by
 * anyone else is rejected with 403. One document per table means saving one
 * table never overwrites another.
 */
export function workspaceTableColumnsStore(
  httpClient: Pick<HttpClient, "post">,
  docBase: string,
): TableColumnsStore {
  const segments = docBase.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length % 2 !== 0) {
    throw new Error(`docBase "${docBase}" must be a document path with an even number of segments`);
  }
  const base = segments.join("/");
  const docId = (tableId: string) => {
    checkTableId(tableId);
    return `${base}/tableColumns/${tableId}`;
  };
  return {
    key: `workspace:${base}`,
    async load(tableId) {
      try {
        const doc = await httpClient.post<Partial<TableColumnsDoc> | null>("/orcaagents/db/workspace/doc/read", {
          docId: docId(tableId),
        });
        const columns = doc?.columns;
        return Array.isArray(columns) ? columns.filter((id): id is string => typeof id === "string") : null;
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    async save(tableId, columnIds) {
      const data: TableColumnsDoc = { columns: [...columnIds], updatedAt: new Date().toISOString() };
      await httpClient.post("/orcaagents/db/workspace/doc/write", { docId: docId(tableId), data });
    },
  };
}

let memoryStores = 0;

/** In-memory store for demo data, standalone previews and tests. */
export function memoryTableColumnsStore(initial: Record<string, string[]> = {}): TableColumnsStore {
  const saved = new Map(Object.entries(initial).map(([id, ids]) => [id, [...ids]]));
  memoryStores += 1;
  return {
    key: `memory:${memoryStores}`,
    async load(tableId) {
      checkTableId(tableId);
      const ids = saved.get(tableId);
      return ids ? [...ids] : null;
    },
    async save(tableId, columnIds) {
      checkTableId(tableId);
      saved.set(tableId, [...columnIds]);
    },
  };
}
