import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import { defaultColumnIds, resolveColumnIds, type ColumnDescriptor, type TableColumnsStore } from "./tableColumns";

export interface UseTableColumnsOptions {
  /** Where the configuration lives — workspaceTableColumnsStore(...) or memoryTableColumnsStore(). */
  store: TableColumnsStore;
  /** Stable id for this table within the app, e.g. "roster". Letters, digits, "-" and "_". */
  tableId: string;
  /** Every column the table can show — the catalog the column editor offers. */
  columns: readonly ColumnDescriptor[];
  /** false: skip loading and use the defaults (e.g. while the store is not known yet). */
  enabled?: boolean;
}

export interface UseTableColumnsResult {
  /** Columns to show, in order — pass to DataTable's visibleColumnIds and useColumnEditor's value. */
  visibleColumnIds: string[];
  /** The catalog defaults — pass to useColumnEditor's defaultValue. */
  defaultColumnIds: string[];
  /** True once a configuration has been saved for this table. */
  configured: boolean;
  isLoading: boolean;
  /**
   * The first load failed, so the table shows the defaults. A failed
   * background refresh keeps the loaded columns and is not reported here.
   */
  loadError: unknown;
  /**
   * The saved columns are loaded (or known to be unset), so editing starts from
   * what everyone sees. Pass `disabled: !ready` to useColumnEditor: while
   * loading, after a failed first load or when disabled, the defaults are
   * shown and saving an edit of them would overwrite the stored columns. A
   * failed background refresh keeps the loaded columns, and stays ready.
   */
  ready: boolean;
  /** Saves for everyone who reads the store. Rejects when the store refuses (e.g. 403 for non-admins). */
  save: (columnIds: string[]) => Promise<void>;
  isSaving: boolean;
  saveError: unknown;
}

/**
 * Loads and saves which columns a DataTable shows. The saved list is resolved
 * against the current catalog, so removed columns drop out and required ones
 * stay. Needs a react-query QueryClientProvider above it.
 */
export function useTableColumns({ store, tableId, columns, enabled = true }: UseTableColumnsOptions): UseTableColumnsResult {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["orca-ui", "table-columns", store.key, tableId] as const, [store.key, tableId]);

  const query = useQuery({
    queryKey,
    queryFn: () => store.load(tableId),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });

  const mutation = useMutation({
    mutationFn: (columnIds: string[]) => store.save(tableId, columnIds),
    // A load still in flight would land after the save and put the old list
    // back: cancel it before saving, and again for one started meanwhile.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: async (_result, columnIds) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, columnIds);
    },
    // The cancelled load may have been the first one, which would leave the
    // query pending with nothing loaded: load again.
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });

  const saved = query.data ?? null;
  const visibleColumnIds = useMemo(() => resolveColumnIds(columns, saved), [columns, saved]);
  const defaults = useMemo(() => defaultColumnIds(columns), [columns]);

  const { mutateAsync } = mutation;
  const save = useCallback(async (columnIds: string[]) => {
    await mutateAsync(resolveColumnIds(columns, columnIds));
  }, [mutateAsync, columns]);

  return {
    visibleColumnIds,
    defaultColumnIds: defaults,
    configured: saved !== null,
    isLoading: enabled && query.isLoading,
    loadError: query.isLoadingError ? query.error : null,
    ready: enabled && query.data !== undefined,
    save,
    isSaving: mutation.isPending,
    saveError: mutation.error,
  };
}
