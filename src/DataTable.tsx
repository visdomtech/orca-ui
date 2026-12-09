import { HolderOutlined, LockOutlined, MinusCircleFilled, PlusOutlined } from "@ant-design/icons";
import { Empty, Select, Table, theme, type RefSelectProps } from "antd";
import type { ColumnType, SortOrder } from "antd/es/table/interface";
import { useCallback, useMemo, useRef, useState, type CSSProperties, type DragEvent, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "./Button";
import { sortFromTableChange } from "./dataTableEvents";
import { canRemoveColumn, moveColumnId, resolveColumnIds, shiftColumnId } from "./tableColumns";

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  editable?: boolean;
  renderEditor?: (row: T, commit: () => void, cancel: () => void) => ReactNode;
  width?: number | string;
  align?: "left" | "center" | "right";
  /** Plain-text name for the column editor when `header` is not a string. */
  label?: string;
  /** false: always shown; the column editor cannot remove it. Default true. */
  hideable?: boolean;
  /** true: offered in the column editor but hidden until added. */
  defaultHidden?: boolean;
}

/** Column edit mode: headers can be removed, moved and added. See useColumnEditor. */
export interface DataTableColumnEditing {
  /** The new ordered column ids after a remove, a move or an add. */
  onChange: (columnIds: string[]) => void;
  /** true: headers stay in edit mode but are locked, e.g. while Done is saving. */
  disabled?: boolean;
}

export type SortDirection = "asc" | "desc";
export interface SortState {
  id: string;
  direction: SortDirection;
}

export interface PaginationState {
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: number[];
  onPageChange: (next: number) => void;
  onPageSizeChange?: (next: number) => void;
}

export type SelectionMode = "none" | "single" | "multi";

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  skeletonRows?: number;
  emptyState?: ReactNode;
  density?: "comfortable" | "compact";
  stickyHeader?: boolean;
  onRowClick?: (row: T) => void;

  sort?: SortState | null;
  onSortChange?: (next: SortState | null) => void;

  selection?: SelectionMode;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;

  pagination?: PaginationState;

  /**
   * Columns to show, in order (from useTableColumns / useColumnEditor). Unknown
   * ids are ignored and `hideable: false` columns are always kept. Omitted:
   * every column except those marked `defaultHidden`, in `columns` order.
   */
  visibleColumnIds?: readonly string[];

  /**
   * Puts the headers in edit mode: each hideable column gets a remove button,
   * every header can be dragged (or moved with ← →, removed with Delete when
   * focused), and sorting pauses. A + at the right end adds a column whose
   * header picks the field from the hidden ones. Pass useColumnEditor's state
   * while editing.
   */
  columnEditing?: DataTableColumnEditing;
}

/**
 * Columns with a set width truncate their header on one line, as cells do,
 * instead of wrapping it a letter at a time. The full text shows as a native
 * tooltip. Columns without a width keep their natural header: in the table's
 * auto layout a one-line header would widen the column rather than truncate.
 */
const HEADER_TITLE_STYLE: CSSProperties = {
  display: "block",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  wordBreak: "keep-all",
};

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyState,
  density = "comfortable",
  stickyHeader = false,
  onRowClick,
  sort,
  onSortChange,
  selection = "none",
  selectedIds = [],
  onSelectionChange,
  pagination,
  visibleColumnIds,
  columnEditing,
}: DataTableProps<T>) {
  const { token } = theme.useToken();
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: "before" | "after" } | null>(null);
  // A column added with + whose field is not chosen yet; lives only in edit mode.
  const [adding, setAdding] = useState(false);
  const editing = Boolean(columnEditing);
  const [wasEditing, setWasEditing] = useState(editing);
  if (wasEditing !== editing) {
    setWasEditing(editing);
    setAdding(false);
    // A drag cut short by leaving edit mode never gets its dragend.
    setDragId(null);
    setDropTarget(null);
  }
  // Locked headers (e.g. while saving) cannot take a new column: drop the picker.
  if (adding && columnEditing?.disabled) setAdding(false);

  const shownColumns = useMemo(() => {
    if (!visibleColumnIds) return columns.filter((c) => !c.defaultHidden || c.hideable === false);
    const byId = new Map(columns.map((c) => [c.id, c]));
    return resolveColumnIds(columns, visibleColumnIds).map((id) => byId.get(id) as DataTableColumn<T>);
  }, [columns, visibleColumnIds]);

  const antColumns = useMemo<ColumnType<T>[]>(
    () => {
      const shownIds = shownColumns.map((c) => c.id);
      const built = shownColumns.map((col) => {
        if (columnEditing) {
          return editingColumn(col, {
            ids: shownIds,
            removable: canRemoveColumn(shownColumns, shownIds, col.id),
            disabled: Boolean(columnEditing.disabled),
            onChange: columnEditing.onChange,
            dragId,
            setDragId,
            dropSide: dropTarget?.id === col.id ? dropTarget.side : null,
            setDropTarget,
            token,
          });
        }
        let sortOrder: SortOrder | null | undefined;
        if (col.sortable) {
          sortOrder =
            sort?.id === col.id ? (sort.direction === "asc" ? "ascend" : "descend") : null;
        }
        return {
          key: col.id,
          title:
            col.width == null ? (
              col.header
            ) : (
              <span
                title={typeof col.header === "string" ? col.header : col.label}
                style={HEADER_TITLE_STYLE}
              >
                {col.header}
              </span>
            ),
          align: col.align,
          width: col.width,
          sorter: col.sortable ? true : undefined,
          sortOrder,
          sortDirections: ["ascend", "descend"] as SortOrder[],
          showSorterTooltip: false,
          render: (_: unknown, row: T) => col.render(row),
        };
      });
      if (!columnEditing) return built;

      const shown = new Set(shownIds);
      const hidden = columns.filter((c) => !shown.has(c.id));
      if (adding) {
        built.push(pickerColumn<T>(hidden, token, {
          onPick: (id, from) => {
            columnEditing.onChange([...shownIds, id]);
            setAdding(false);
            focusLater(from, headerSelector(id));
          },
          onDiscard: (from) => {
            setAdding(false);
            focusLater(from, ADD_BUTTON_SELECTOR);
          },
        }));
      }
      built.push(
        addColumn<T>({
          disabled: adding || hidden.length === 0 || Boolean(columnEditing.disabled),
          everyColumnShown: hidden.length === 0,
          onAdd: () => setAdding(true),
        }),
      );
      return built;
    },
    [shownColumns, columns, sort, columnEditing, adding, dragId, dropTarget, token],
  );

  return (
    <Table<T>
      dataSource={data}
      columns={antColumns}
      rowKey={rowKey}
      loading={loading}
      size={density === "compact" ? "small" : "middle"}
      sticky={stickyHeader}
      bordered={false}
      onRow={
        onRowClick
          ? (row) => ({
              onClick: () => onRowClick(row),
              style: { cursor: "pointer" },
            })
          : undefined
      }
      rowSelection={
        selection === "none"
          ? undefined
          : {
              type: selection === "multi" ? "checkbox" : "radio",
              selectedRowKeys: selectedIds,
              // Keep selected rows that are not in `data` (filtered out or on
              // another page): without this antd drops them on the next tick.
              preserveSelectedRowKeys: true,
              onChange: (keys) => onSelectionChange?.(keys as string[]),
            }
      }
      onChange={(_pagination, _filters, sorter, extra) => {
        if (!onSortChange) return;
        const next = sortFromTableChange(sorter, extra?.action);
        if (next !== undefined) onSortChange(next);
      }}
      pagination={
        pagination
          ? {
              current: pagination.page + 1,
              pageSize: pagination.pageSize,
              total: pagination.total,
              pageSizeOptions: pagination.pageSizeOptions?.map(String) ?? ["10", "25", "50", "100"],
              showSizeChanger: Boolean(pagination.onPageSizeChange),
              onChange: (page, size) => {
                if (size !== pagination.pageSize && pagination.onPageSizeChange) {
                  pagination.onPageSizeChange(size);
                }
                pagination.onPageChange(page - 1);
              },
            }
          : false
      }
      locale={{
        emptyText: emptyState ?? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No rows" />,
      }}
    />
  );
}

// ─── column edit mode ────────────────────────────────────────────────────────

interface EditingContext {
  ids: string[];
  removable: boolean;
  /** Locked: shown in edit mode, but nothing can be moved, removed or added. */
  disabled: boolean;
  onChange: (columnIds: string[]) => void;
  dragId: string | null;
  setDragId: (id: string | null) => void;
  dropSide: "before" | "after" | null;
  setDropTarget: (target: { id: string; side: "before" | "after" } | null) => void;
  token: ReturnType<typeof theme.useToken>["token"];
}

const headerSelector = (id: string) => `th[data-column-id="${CSS.escape(id)}"]`;

/**
 * Focuses `selector` in the header row holding `from` once the edit has been
 * rendered: moving, removing or adding a column replaces the focused node.
 */
function focusLater(from: Element, selector: string): void {
  const headerRow = from.closest("tr");
  if (!headerRow) return;
  requestAnimationFrame(() => headerRow.querySelector<HTMLElement>(selector)?.focus());
}

function plainName<T>(col: DataTableColumn<T>): string {
  return col.label ?? (typeof col.header === "string" ? col.header : col.id);
}

/** A header in edit mode: ⊖ remove (or a lock), the title, a drag handle. */
function editingColumn<T>(col: DataTableColumn<T>, ctx: EditingContext): ColumnType<T> {
  const { ids, removable, disabled, onChange, token } = ctx;
  const name = plainName(col);
  const remove = (from: Element) => {
    const index = ids.indexOf(col.id);
    // Focus the header that takes this one's place, or the one before it.
    const next = ids[index + 1] ?? ids[index - 1];
    onChange(ids.filter((id) => id !== col.id));
    if (next) focusLater(from, headerSelector(next));
  };
  const sideOf = (event: DragEvent<HTMLElement>): "before" | "after" => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left + rect.width / 2 ? "before" : "after";
  };
  const dropShadow =
    ctx.dropSide === "before"
      ? `inset 3px 0 0 ${token.colorPrimary}`
      : ctx.dropSide === "after"
        ? `inset -3px 0 0 ${token.colorPrimary}`
        : undefined;

  return {
    key: col.id,
    align: col.align,
    width: col.width,
    title: (
      <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        {removable ? (
          <button
            type="button"
            aria-label={`Remove column ${name}`}
            title={`Remove ${name}`}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              remove(event.currentTarget);
            }}
            style={{
              display: "inline-flex",
              flexShrink: 0,
              padding: 0,
              border: 0,
              background: "transparent",
              color: disabled ? token.colorTextDisabled : token.colorError,
              fontSize: 16,
              cursor: disabled ? "not-allowed" : "pointer",
            }}
          >
            <MinusCircleFilled />
          </button>
        ) : (
          <LockOutlined
            title="Always shown"
            aria-label="Always shown"
            style={{ flexShrink: 0, color: token.colorTextTertiary }}
          />
        )}
        <span title={name} style={{ ...HEADER_TITLE_STYLE, flex: 1, minWidth: 0 }}>
          {col.header}
        </span>
        <HolderOutlined aria-hidden style={{ flexShrink: 0, color: token.colorTextTertiary, cursor: "grab" }} />
      </span>
    ),
    render: (_: unknown, row: T) => col.render(row),
    onHeaderCell: () => ({
      draggable: !disabled,
      tabIndex: 0,
      "data-column-id": col.id,
      "aria-label": `${name} column. Drag, or press left and right arrows, to move it${
        removable ? "; Delete removes it" : ""
      }.`,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        if (disabled) return;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", col.id);
        ctx.setDragId(col.id);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (disabled || !ctx.dragId || ctx.dragId === col.id) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        const side = sideOf(event);
        if (ctx.dropSide !== side) ctx.setDropTarget({ id: col.id, side });
      },
      onDragLeave: () => ctx.setDropTarget(null),
      onDrop: (event: DragEvent<HTMLElement>) => {
        event.preventDefault();
        if (ctx.dragId && !disabled) onChange(moveColumnId(ids, ctx.dragId, col.id, sideOf(event)));
        ctx.setDragId(null);
        ctx.setDropTarget(null);
      },
      onDragEnd: () => {
        ctx.setDragId(null);
        ctx.setDropTarget(null);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (disabled || event.target !== event.currentTarget) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          onChange(shiftColumnId(ids, col.id, event.key === "ArrowLeft" ? -1 : 1));
          focusLater(event.currentTarget, headerSelector(col.id));
        } else if ((event.key === "Delete" || event.key === "Backspace") && removable) {
          event.preventDefault();
          remove(event.currentTarget);
        }
      },
      style: {
        cursor: disabled ? "default" : "grab",
        userSelect: "none",
        background: token.colorPrimaryBg,
        boxShadow: dropShadow,
        opacity: ctx.dragId === col.id ? 0.5 : 1,
      },
    }),
  };
}

const ADD_COLUMN_KEY = "__orca_add_column__";
const PICKER_COLUMN_KEY = "__orca_new_column__";
const ADD_BUTTON_SELECTOR = `th[data-column-id="${ADD_COLUMN_KEY}"] button`;

/** The + at the right end of the header in edit mode. */
function addColumn<T>({
  disabled,
  everyColumnShown,
  onAdd,
}: {
  disabled: boolean;
  everyColumnShown: boolean;
  onAdd: () => void;
}): ColumnType<T> {
  return {
    key: ADD_COLUMN_KEY,
    width: 56,
    align: "center",
    onHeaderCell: () => ({ "data-column-id": ADD_COLUMN_KEY }) as HTMLAttributes<HTMLElement>,
    title: (
      <Button
        variant="soft"
        size="sm"
        leading={<PlusOutlined />}
        onClick={onAdd}
        disabled={disabled}
        aria-label="Add column"
        title={everyColumnShown ? "Every column is shown" : "Add column"}
      />
    ),
    render: () => null,
  };
}

/** A just-added column: its header picks which hidden field it shows. */
function pickerColumn<T>(
  hidden: readonly DataTableColumn<T>[],
  token: EditingContext["token"],
  {
    onPick,
    onDiscard,
  }: {
    /** `from`: an element in the header row, to put focus back in it. */
    onPick: (id: string, from: Element) => void;
    onDiscard: (from: Element) => void;
  },
): ColumnType<T> {
  return {
    key: PICKER_COLUMN_KEY,
    width: 220,
    title: (
      <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <button
          type="button"
          aria-label="Discard new column"
          title="Discard"
          onClick={(event) => onDiscard(event.currentTarget)}
          style={{
            display: "inline-flex",
            flexShrink: 0,
            padding: 0,
            border: 0,
            background: "transparent",
            color: token.colorError,
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          <MinusCircleFilled />
        </button>
        <FieldPicker
          options={hidden.map((c) => ({ value: c.id, label: plainName(c) }))}
          onPick={onPick}
          onDiscard={onDiscard}
        />
      </span>
    ),
    onHeaderCell: () => ({ style: { background: token.colorPrimaryBg } }),
    render: () => null,
  };
}

/**
 * The new column's field select: opens and takes focus as soon as the column
 * appears. antd also renders header titles into a hidden measure row to size
 * columns; that copy stays closed so only one dropdown opens.
 */
function FieldPicker({
  options,
  onPick,
  onDiscard,
}: {
  options: { value: string; label: string }[];
  onPick: (id: string, from: Element) => void;
  onDiscard: (from: Element) => void;
}) {
  const selectRef = useRef<RefSelectProps>(null);
  const hostEl = useRef<HTMLSpanElement | null>(null);
  const [live, setLive] = useState(false);
  const [open, setOpen] = useState(true);
  const hostRef = useCallback((host: HTMLSpanElement | null) => {
    if (!host || host.closest(".ant-table-measure-row")) return;
    hostEl.current = host;
    setLive(true);
    requestAnimationFrame(() => selectRef.current?.focus());
  }, []);
  return (
    <span ref={hostRef} style={{ display: "flex", flex: 1, minWidth: 0 }}>
      <Select<string>
        ref={selectRef}
        size="small"
        open={live && open}
        onOpenChange={setOpen}
        showSearch={{ optionFilterProp: "label" }}
        placeholder="Choose a field"
        aria-label="Field for the new column"
        style={{ flex: 1, minWidth: 0 }}
        options={options}
        onChange={(id) => {
          if (hostEl.current) onPick(id, hostEl.current);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") onDiscard(event.currentTarget);
        }}
      />
    </span>
  );
}
