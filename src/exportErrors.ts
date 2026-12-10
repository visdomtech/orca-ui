import type { ExportFormat } from "./exportFormats";
import { isAbortError } from "./googleSheets";

const FORMAT_NAMES: Record<ExportFormat, string> = {
  csv: "CSV",
  json: "JSON",
  pdf: "PDF",
  gsheet: "Google Sheets",
};

// Messages that say nothing a user can act on: bare status lines, network
// failures, and a lazy chunk (e.g. jsPDF) that couldn't be fetched.
const UNHELPFUL =
  /^HTTP \d+|failed to fetch|networkerror|network request failed|load failed|dynamically imported module|chunk/i;

/**
 * Why an export failed, in words a user can act on — or null when there is
 * nothing to show (the export was cancelled). Clear messages pass through;
 * hosts' HTTP clients carry the server's reason as `response`/`body`/`data`
 * (Huma puts it in `detail`), which is preferred over the error's message.
 */
export function exportErrorMessage(err: unknown, format: ExportFormat): string | null {
  if (isAbortError(err)) return null;
  const e = (err ?? {}) as Record<string, unknown>;
  const bodies = [e.response, e.body, e.data].filter(
    (b): b is Record<string, unknown> => !!b && typeof b === "object",
  );
  const detail =
    bodies.map((b) => b.detail ?? b.error ?? b.message).find((v): v is string => typeof v === "string" && !!v.trim()) ??
    (err instanceof Error ? err.message.trim() : "");
  return detail && !UNHELPFUL.test(detail) ? detail : `Couldn't export to ${FORMAT_NAMES[format]} — please try again.`;
}
