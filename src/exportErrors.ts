import { EXPORT_FORMAT_LABELS, type ExportFormat } from "./exportFormats";

// Messages that say nothing a user can act on: bare status lines, network
// failures, aborts, and a lazy chunk (e.g. jsPDF) that couldn't be fetched.
// Anchored so a server reason that merely mentions an upload or an abort
// still shows.
const UNHELPFUL =
  /^HTTP \d+|failed to fetch|networkerror|network request failed|\bload failed\b|dynamically imported module|loading (css )?chunk \S+ failed|signal is aborted|operation was aborted|^aborted\b/i;

/**
 * Why an export failed, in words a user can act on. Clear messages pass
 * through; hosts' HTTP clients carry the server's reason as
 * `response`/`body`/`data` (Huma puts it in `detail`), which is preferred
 * over the error's own message. Anything else gets a generic retry line.
 */
export function exportErrorMessage(err: unknown, format: ExportFormat): string {
  const generic = `Couldn't export to ${EXPORT_FORMAT_LABELS[format]} — please try again.`;
  const e = (err ?? {}) as Record<string, unknown>;
  // Browsers word aborts and timeouts differently; the name is reliable.
  if (e.name === "AbortError" || e.name === "TimeoutError") return generic;
  const bodies = [e.response, e.body, e.data].filter(
    (b): b is Record<string, unknown> => !!b && typeof b === "object",
  );
  const detail =
    bodies
      .map((b) => b.detail ?? b.error ?? b.message)
      .find((v): v is string => typeof v === "string" && !!v.trim()) ??
    (err instanceof Error ? err.message.trim() : "");
  return detail && !UNHELPFUL.test(detail) ? detail : generic;
}
