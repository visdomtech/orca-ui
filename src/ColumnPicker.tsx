import { ArrowDownOutlined, ArrowUpOutlined, SearchOutlined, TableOutlined } from "@ant-design/icons";
import { Button as AntButton, Checkbox, Dropdown, Input, Tooltip, theme } from "antd";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { defaultColumnIds, resolveColumnIds, sameColumnIds } from "./tableColumns";

/** A column the picker offers. DataTableColumn<T> satisfies it. */
export interface ColumnPickerColumn {
  id: string;
  /** Plain-text name; falls back to `header` when that is a string, then the id. */
  label?: string;
  header?: ReactNode;
  /** false: always shown — the checkbox is locked. */
  hideable?: boolean;
  defaultHidden?: boolean;
}

export interface ColumnPickerProps {
  /** Every column the table can show. */
  columns: readonly ColumnPickerColumn[];
  /** Columns shown now, in order. */
  value: readonly string[];
  /** Called with the new ordered list on Apply. A rejected promise keeps the panel open. */
  onChange: (next: string[]) => void | Promise<void>;
  /** What "Reset to default" restores. Defaults to the catalog defaults. */
  defaultValue?: readonly string[];
  /** Trigger text. */
  label?: ReactNode;
  /** One line under the panel title, e.g. who the change applies to. */
  note?: ReactNode;
  /** Shown above the footer when the last Apply failed. */
  error?: ReactNode;
  saving?: boolean;
  disabled?: boolean;
  placement?: "bottomLeft" | "bottomRight";
}

const SEARCH_THRESHOLD = 8;

function nameOf(column: ColumnPickerColumn): string {
  if (column.label) return column.label;
  if (typeof column.header === "string") return column.header;
  return column.id;
}

/**
 * Lets someone choose which DataTable columns are shown and in what order:
 * shown columns can be reordered or hidden, hidden ones added back. Edits stay
 * in the panel until Apply, so a stored configuration is written once.
 */
export function ColumnPicker({
  columns,
  value,
  onChange,
  defaultValue,
  label = "Columns",
  note,
  error,
  saving = false,
  disabled = false,
  placement = "bottomRight",
}: ColumnPickerProps) {
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const current = useMemo(() => resolveColumnIds(columns, value), [columns, value]);
  const defaults = useMemo(
    () => (defaultValue ? resolveColumnIds(columns, defaultValue) : defaultColumnIds(columns)),
    [columns, defaultValue],
  );

  const openPanel = (next: boolean) => {
    if (next) {
      setDraft(current);
      setQuery("");
    }
    setOpen(next);
  };

  const q = query.trim().toLowerCase();
  const matches = (id: string) => !q || nameOf(byId.get(id) ?? { id }).toLowerCase().includes(q);
  const shownSet = new Set(draft);
  const hidden = columns
    .filter((c) => !shownSet.has(c.id))
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  const move = (index: number, delta: number) => {
    const next = [...draft];
    const [id] = next.splice(index, 1);
    next.splice(index + delta, 0, id);
    setDraft(next);
  };
  const toggle = (id: string) => {
    setDraft(shownSet.has(id) ? draft.filter((x) => x !== id) : [...draft, id]);
  };

  const apply = async () => {
    try {
      await onChange(resolveColumnIds(columns, draft));
      setOpen(false);
    } catch {
      // The caller shows the failure via `error`; keep the edits so they can retry.
    }
  };

  const rowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 8px",
    borderRadius: token.borderRadius,
    fontSize: 14,
    minHeight: 32,
  };
  const sectionLabel: CSSProperties = {
    padding: "8px 8px 4px",
    fontSize: 12,
    fontWeight: 600,
    color: token.colorTextSecondary,
  };

  const panel = (
    <div
      role="dialog"
      aria-label="Choose columns"
      style={{
        width: 320,
        display: "flex",
        flexDirection: "column",
        background: token.colorBgElevated,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        border: `1px solid ${token.colorBorderSecondary}`,
        overflow: "hidden",
      }}
    >
      <div style={{ padding: "12px 12px 8px", borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: token.colorText }}>Columns</div>
        {note ? <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 2 }}>{note}</div> : null}
        {columns.length > SEARCH_THRESHOLD ? (
          <Input
            size="small"
            allowClear
            placeholder="Find a column"
            prefix={<SearchOutlined />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ marginTop: 8 }}
          />
        ) : null}
      </div>

      <div style={{ maxHeight: "min(420px, 55vh)", overflowY: "auto", padding: 4 }}>
        <div style={sectionLabel}>Shown ({draft.length})</div>
        {draft.map((id, index) => {
          if (!matches(id)) return null;
          const column = byId.get(id);
          if (!column) return null;
          const locked = column.hideable === false;
          const checkbox = (
            <Checkbox checked disabled={locked} onChange={() => toggle(id)} aria-label={`Hide ${nameOf(column)}`} />
          );
          return (
            <div key={id} style={rowStyle} data-column-id={id}>
              {locked ? <Tooltip title="Always shown">{checkbox}</Tooltip> : checkbox}
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {nameOf(column)}
              </span>
              <AntButton
                type="text"
                size="small"
                icon={<ArrowUpOutlined />}
                aria-label={`Move ${nameOf(column)} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              />
              <AntButton
                type="text"
                size="small"
                icon={<ArrowDownOutlined />}
                aria-label={`Move ${nameOf(column)} down`}
                disabled={index === draft.length - 1}
                onClick={() => move(index, 1)}
              />
            </div>
          );
        })}

        {hidden.length ? <div style={sectionLabel}>Hidden ({hidden.length})</div> : null}
        {hidden.map((column) =>
          matches(column.id) ? (
            <div
              key={column.id}
              style={{ ...rowStyle, cursor: "pointer" }}
              data-column-id={column.id}
              onClick={() => toggle(column.id)}
              onMouseEnter={(e) => (e.currentTarget.style.background = token.colorFillTertiary)}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <Checkbox checked={false} aria-label={`Show ${nameOf(column)}`} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {nameOf(column)}
              </span>
            </div>
          ) : null,
        )}
      </div>

      {error ? (
        <div style={{ padding: "8px 12px", fontSize: 12, color: token.colorError, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          {error}
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 12px",
          borderTop: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <AntButton type="text" size="small" disabled={sameColumnIds(draft, defaults)} onClick={() => setDraft(defaults)}>
          Reset to default
        </AntButton>
        <span style={{ flex: 1 }} />
        <AntButton size="small" onClick={() => setOpen(false)}>
          Cancel
        </AntButton>
        <AntButton
          type="primary"
          size="small"
          loading={saving}
          disabled={sameColumnIds(draft, current)}
          onClick={() => void apply()}
        >
          Apply
        </AntButton>
      </div>
    </div>
  );

  return (
    <Dropdown
      open={open}
      onOpenChange={(next, info) => {
        // Clicks inside the panel must not close it; only the trigger and outside clicks do.
        if (!next && info?.source === "menu") return;
        if (saving && !next) return;
        openPanel(next);
      }}
      trigger={["click"]}
      placement={placement}
      disabled={disabled}
      popupRender={() => panel}
    >
      <AntButton icon={<TableOutlined />} disabled={disabled}>
        {label}
      </AntButton>
    </Dropdown>
  );
}
