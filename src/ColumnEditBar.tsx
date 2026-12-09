import { HolderOutlined, MinusCircleFilled, PlusOutlined } from "@ant-design/icons";
import { theme } from "antd";
import type { ReactNode } from "react";

import { Button } from "./Button";
import type { ColumnEditor } from "./useColumnEditor";

export interface ColumnEditBarProps {
  /** From useColumnEditor. The bar renders nothing unless `editor.editing`. */
  editor: ColumnEditor;
  /** One line beside the title, e.g. who the change applies to. */
  note?: ReactNode;
  /** Text for a failed save; defaults to a generic message. */
  errorMessage?: (error: unknown) => ReactNode;
}

/**
 * The strip shown above a DataTable in column edit mode: what the mode is,
 * and Reset / Cancel / Done. Removing, moving and adding columns happen on the
 * table's own headers (DataTable `columnEditing`).
 */
export function ColumnEditBar({ editor, note, errorMessage }: ColumnEditBarProps) {
  const { token } = theme.useToken();
  if (!editor.editing) return null;

  const muted = { fontSize: 12, color: token.colorTextSecondary } as const;

  return (
    <div
      role="region"
      aria-label="Edit columns"
      style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%", minWidth: 0 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600, color: token.colorText }}>Editing columns</span>
        {note ? <span style={muted}>{note}</span> : null}
        <span style={{ ...muted, display: "inline-flex", alignItems: "center", gap: 4 }}>
          <MinusCircleFilled style={{ color: token.colorError }} /> removes ·
          <HolderOutlined /> drag to move · <PlusOutlined /> adds
        </span>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 8 }}>
          <Button variant="ghost" size="sm" onClick={editor.reset} disabled={!editor.canReset || editor.saving}>
            Reset to default
          </Button>
          <Button variant="secondary" size="sm" onClick={editor.cancel} disabled={editor.saving}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={() => void editor.done()} loading={editor.saving}>
            Done
          </Button>
        </span>
      </div>

      {editor.error ? (
        <span role="alert" style={{ fontSize: 12, color: token.colorError }}>
          {errorMessage ? errorMessage(editor.error) : "Couldn't save the columns. Try again."}
        </span>
      ) : null}
    </div>
  );
}
