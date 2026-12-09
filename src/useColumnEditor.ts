import { useCallback, useRef, useState } from "react";

import { sameColumnIds } from "./tableColumns";

export interface UseColumnEditorOptions {
  /** Columns shown now, in order (useTableColumns' visibleColumnIds). */
  value: readonly string[];
  /** What "Reset to default" restores (useTableColumns' defaultColumnIds). */
  defaultValue?: readonly string[];
  /** Keeps the edited list. A rejection keeps the table in edit mode and shows the error. */
  onSave: (columnIds: string[]) => void | Promise<unknown>;
  /**
   * true: `start` does nothing. Pass `!ready` from useTableColumns so nobody
   * edits (and then saves) the defaults shown while the saved columns are
   * still loading or failed to load.
   */
  disabled?: boolean;
}

/** Edit-mode state for a table's columns; pass it to ColumnEditBar and DataTable. */
export interface ColumnEditor {
  editing: boolean;
  /** Columns to show: the draft while editing, otherwise `value`. */
  visibleColumnIds: readonly string[];
  /** Replaces the draft (DataTable's columnEditing.onChange). Ignored while saving. */
  setDraft: (columnIds: string[]) => void;
  start: () => void;
  /** Leaves edit mode without saving. Ignored while saving. */
  cancel: () => void;
  /** Saves the draft when it differs from what editing started from, then leaves edit mode. */
  done: () => Promise<void>;
  /** Puts the default columns in the draft; saved on Done. */
  reset: () => void;
  /** The draft differs from the defaults, so Reset would change something. */
  canReset: boolean;
  /** Done is saving; pass as DataTable's columnEditing.disabled so headers lock meanwhile. */
  saving: boolean;
  /** The last Done failed. Cleared on the next edit, Cancel or Done. */
  error: unknown;
}

/** An edit in progress: the columns it started from, and the draft. */
interface Session {
  base: readonly string[];
  ids: readonly string[];
}

/**
 * Phone-style edit mode for a DataTable's columns: Start puts the table in
 * edit mode, where headers can be removed and dragged and hidden columns
 * added; nothing is saved until Done.
 *
 * Done saves only what the user changed: it compares the draft with the
 * columns editing started from, not with `value` now. While the draft is
 * untouched it follows `value`, so columns that load or change during the
 * edit are shown and never overwritten by a stale copy.
 */
export function useColumnEditor({ value, defaultValue, onSave, disabled = false }: UseColumnEditorOptions): ColumnEditor {
  const [session, setSession] = useState<Session | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Read by setDraft, which must stay stable for DataTable.
  const savingRef = useRef(false);

  // Follow `value` while the draft is untouched. (While saving the draft
  // always differs from base; `!saving` just keeps that explicit.)
  if (session && !saving && sameColumnIds(session.ids, session.base) && !sameColumnIds(session.base, value)) {
    setSession({ base: value, ids: value });
  }

  const setDraft = useCallback((columnIds: string[]) => {
    if (savingRef.current) return;
    setSession((current) => (current === null ? current : { ...current, ids: columnIds }));
    setError(null);
  }, []);

  const start = useCallback(() => {
    if (disabled) return;
    setSession({ base: value, ids: value });
    setError(null);
  }, [value, disabled]);

  const cancel = useCallback(() => {
    if (savingRef.current) return;
    setSession(null);
    setError(null);
  }, []);

  const done = useCallback(async () => {
    if (session === null || savingRef.current) return;
    if (sameColumnIds(session.ids, session.base)) {
      setSession(null);
      setError(null);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave([...session.ids]);
      setSession(null);
    } catch (failure) {
      setError(failure ?? new Error("Save failed"));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [session, onSave]);

  const reset = useCallback(() => {
    if (defaultValue) setDraft([...defaultValue]);
  }, [defaultValue, setDraft]);

  return {
    editing: session !== null,
    visibleColumnIds: session?.ids ?? value,
    setDraft,
    start,
    cancel,
    done,
    reset,
    canReset: Boolean(defaultValue && session && !sameColumnIds(session.ids, defaultValue)),
    saving,
    error,
  };
}
