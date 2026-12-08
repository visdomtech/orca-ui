import { useCallback, useState } from "react";

import { sameColumnIds } from "./tableColumns";

export interface UseColumnEditorOptions {
  /** Columns shown now, in order (useTableColumns' visibleColumnIds). */
  value: readonly string[];
  /** What "Reset to default" restores (useTableColumns' defaultColumnIds). */
  defaultValue?: readonly string[];
  /** Keeps the edited list. A rejection keeps the table in edit mode and shows the error. */
  onSave: (columnIds: string[]) => void | Promise<unknown>;
}

/** Edit-mode state for a table's columns; pass it to ColumnEditBar and DataTable. */
export interface ColumnEditor {
  editing: boolean;
  /** Columns to show: the draft while editing, otherwise `value`. */
  visibleColumnIds: readonly string[];
  /** Replaces the draft (DataTable's columnEditing.onChange, the bar's add chips). */
  setDraft: (columnIds: string[]) => void;
  start: () => void;
  cancel: () => void;
  /** Saves the draft when it changed, then leaves edit mode. */
  done: () => Promise<void>;
  /** Puts the default columns in the draft; saved on Done. */
  reset: () => void;
  /** The draft differs from the defaults, so Reset would change something. */
  canReset: boolean;
  saving: boolean;
  /** The last Done failed. Cleared on the next edit, Cancel or Done. */
  error: unknown;
}

/**
 * Phone-style edit mode for a DataTable's columns: Start puts the table in
 * edit mode, where headers can be removed and dragged and hidden columns
 * added; nothing is saved until Done.
 */
export function useColumnEditor({ value, defaultValue, onSave }: UseColumnEditorOptions): ColumnEditor {
  const [draft, setDraftState] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const setDraft = useCallback((columnIds: string[]) => {
    setDraftState((current) => (current === null ? current : columnIds));
    setError(null);
  }, []);

  const start = useCallback(() => {
    setDraftState([...value]);
    setError(null);
  }, [value]);

  const cancel = useCallback(() => {
    setDraftState(null);
    setError(null);
  }, []);

  const done = useCallback(async () => {
    if (draft === null) return;
    if (sameColumnIds(draft, value)) {
      setDraftState(null);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      setDraftState(null);
    } catch (failure) {
      setError(failure ?? new Error("Save failed"));
    } finally {
      setSaving(false);
    }
  }, [draft, value, onSave]);

  const reset = useCallback(() => {
    if (defaultValue) setDraft([...defaultValue]);
  }, [defaultValue, setDraft]);

  return {
    editing: draft !== null,
    visibleColumnIds: draft ?? value,
    setDraft,
    start,
    cancel,
    done,
    reset,
    canReset: Boolean(defaultValue && draft && !sameColumnIds(draft, defaultValue)),
    saving,
    error,
  };
}
