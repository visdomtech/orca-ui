// Reusable "Export ▾" dropdown. CSV / JSON / PDF are built in the browser;
// Google Sheets is plugged in via `onExportGoogleSheets` (pair it with
// `exportToGoogleSheets` from ./googleSheets).
//
// Data access:
//   • `rows` may be a plain array (eager) or a function returning either rows
//     or a Promise of rows (lazy). Lazy lets callers skip serialization work
//     until the user actually picks a format.
//
// Which items appear:
//   • `formats` prop overrides the default order (duplicates are dropped).
//   • If omitted: csv, json, pdf, and gsheet when `onExportGoogleSheets` is set.
//   • gsheet is silently dropped when the handler isn't wired.
//
// Built on orca-ui's Menu (antd Dropdown) and Button, so it follows the app's
// antd theme and gets the dropdown's portal, focus and keyboard handling.

import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";

import { Button } from "./Button";
import { exportErrorMessage } from "./exportErrors";
import {
  EXPORT_FORMAT_LABELS,
  exportCsv,
  exportJson,
  exportPdf,
  preloadPdfLib,
  resolveRows,
  type ExportFormat,
  type ExportPayload,
  type ExportRows,
} from "./exportFormats";
import { isGoogleSheetsUrl, openGoogleSheetsTab } from "./googleSheets";
import { Menu, type MenuAlign } from "./Menu";
import { LIGHT_TONES } from "./palette";

export type { ExportFormat, ExportPayload, ExportRows };

/** What ExportMenu hands the Google Sheets handler besides the payload. */
export interface ExportGoogleSheetsContext {
  /**
   * A blank tab opened on the click (null if the browser blocked it).
   * exportToGoogleSheets shows Google sign-in and then the new spreadsheet
   * there. ExportMenu keeps it only if the handler resolves to
   * `{ shownInTab: true }` (as exportToGoogleSheets does when it showed the
   * sheet); otherwise, and when the export fails or is aborted, it's closed.
   */
  tab: Window | null;
  /** Aborted when the menu unmounts mid-export. */
  signal: AbortSignal;
}

/**
 * What the Google Sheets handler resolves to — exportToGoogleSheets's result
 * fits. Return it rather than dropping it: without `shownInTab: true` the
 * tab is closed, and without `spreadsheetUrl` no link can be shown instead.
 */
export interface ExportGoogleSheetsResult {
  /** Whether the new sheet is showing in `context.tab`. */
  shownInTab: boolean;
  /** Linked to when the sheet isn't showing in the tab. */
  spreadsheetUrl?: string;
}

export interface ExportMenuProps {
  title: string;
  headers: string[];
  rows: ExportRows;
  /** Which formats to show. Defaults to [csv, json, pdf, gsheet-if-wired]. */
  formats?: ExportFormat[];
  /**
   * Server-side Google Sheets exporter. Omit to hide the Sheets option.
   * Usually `(payload, context) => exportToGoogleSheets(http, payload, context)`.
   * If it resolves to `{ spreadsheetUrl }` (a docs.google.com address) and
   * the sheet isn't showing in the tab, ExportMenu shows an "Open in Google
   * Sheets" link.
   */
  onExportGoogleSheets?: (
    payload: ExportPayload,
    context: ExportGoogleSheetsContext,
  ) => Promise<ExportGoogleSheetsResult | null>;
  /**
   * Called with the original error when an export fails. When set, the host
   * owns showing it (e.g. in a toast) and the menu doesn't show it inline.
   * Failures are also logged with console.error either way.
   */
  onError?: (error: unknown, format: ExportFormat) => void;
  /** Trigger-button label. Default "Export". */
  label?: string;
  /** Which edge of the button the menu lines up with. Default "end". */
  align?: MenuAlign;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
}

const BUSY_LABEL: Record<ExportFormat, string> = {
  csv: "Exporting CSV…",
  json: "Exporting JSON…",
  pdf: "Exporting PDF…",
  gsheet: "Exporting to Sheets…",
};

// --- Icons (inline SVGs; no icon-lib dep).

function DownloadIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
      <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A table/grid glyph — the universal "spreadsheet-ish" mark.
function CsvIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="4" x2="9" y2="20" />
    </svg>
  );
}

// Code braces — instantly reads as JSON.
function JsonIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 4H6a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h2" />
      <path d="M16 4h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-2" />
    </svg>
  );
}

// Dog-eared document; the shape alone reads as "file" at 18px.
function PdfIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <polyline points="14 3 14 8 19 8" />
    </svg>
  );
}

// Google Sheets brand green so the item is scannable without reading the
// label — mirrors Google's own product chip in consent screens.
function GoogleSheetsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" fill="#0F9D58" />
      <path d="M14 3v5h5" fill="#0B8043" />
      <rect x="8" y="11" width="8" height="1.5" fill="#fff" />
      <rect x="8" y="14" width="8" height="1.5" fill="#fff" />
      <rect x="8" y="17" width="8" height="1.5" fill="#fff" />
      <rect x="11.5" y="10" width="1" height="9" fill="#fff" />
    </svg>
  );
}

const FORMAT_ICONS: Record<ExportFormat, () => ReactElement> = {
  csv: CsvIcon,
  json: JsonIcon,
  pdf: PdfIcon,
  gsheet: GoogleSheetsIcon,
};

const ROOT_STYLE: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 12 };
const ERROR_STYLE: CSSProperties = { fontSize: 12, lineHeight: "16px", color: LIGHT_TONES.danger.fg };
const NOTICE_STYLE: CSSProperties = { fontSize: 12, lineHeight: "16px" };
const ICON_STYLE: CSSProperties = { display: "inline-flex", alignItems: "center" };

/** The handler's result, checked: plain JS callers can still return anything. */
function sheetResult(result: ExportGoogleSheetsResult | null | undefined): { url: string | null; shownInTab: boolean } {
  const url = result?.spreadsheetUrl;
  return { url: isGoogleSheetsUrl(url) ? (url as string) : null, shownInTab: result?.shownInTab === true };
}

export function ExportMenu({
  title,
  headers,
  rows,
  formats,
  onExportGoogleSheets,
  onError,
  label = "Export",
  align = "end",
  className,
  style,
  disabled,
}: ExportMenuProps) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Set when a spreadsheet was created but no tab could show it.
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  // Abort a running export (e.g. Google consent polling) when the menu goes away.
  useEffect(() => () => controller.current?.abort(), []);

  const defaults: ExportFormat[] = ["csv", "json", "pdf"];
  if (onExportGoogleSheets) defaults.push("gsheet");
  const items = [...new Set(formats ?? defaults)].filter((f) => f !== "gsheet" || !!onExportGoogleSheets);

  const runExport = async (format: ExportFormat, tab: Window | null) => {
    const ctl = new AbortController();
    controller.current = ctl;
    setBusy(format);
    setError(null);
    setSheetUrl(null);
    try {
      const payload: ExportPayload = { title, headers, rows: await resolveRows(rows) };
      ctl.signal.throwIfAborted();
      switch (format) {
        case "csv":
          await exportCsv(payload);
          break;
        case "json":
          await exportJson(payload);
          break;
        case "pdf":
          await exportPdf(payload);
          break;
        case "gsheet": {
          const result = sheetResult(await onExportGoogleSheets?.(payload, { tab, signal: ctl.signal }));
          if (!result.shownInTab || !tab || tab.closed) {
            tab?.close();
            setSheetUrl(result.url);
          }
          break;
        }
      }
    } catch (e) {
      tab?.close();
      if (ctl.signal.aborted) return;
      console.error("ExportMenu export failed", { format, error: e });
      if (onError) {
        try {
          onError(e, format);
        } catch (callbackError) {
          console.error("ExportMenu onError threw", callbackError);
        }
      } else {
        setError(exportErrorMessage(e, format));
      }
    } finally {
      if (controller.current === ctl) controller.current = null;
      setBusy(null);
    }
  };

  // Runs inside the menu item's click: the Sheets tab must open here, before
  // any await, or the browser blocks it.
  const pick = (id: string) => {
    const format = id as ExportFormat;
    void runExport(format, format === "gsheet" ? openGoogleSheetsTab() : null);
  };

  const cannotExport = !!disabled || items.length === 0;

  return (
    <div className={className} style={{ ...ROOT_STYLE, ...style }}>
      {error ? (
        <span role="alert" style={ERROR_STYLE}>
          {error}
        </span>
      ) : null}
      {sheetUrl ? (
        <span role="status" style={NOTICE_STYLE}>
          Spreadsheet created.{" "}
          <a href={sheetUrl} target="_blank" rel="noopener noreferrer">
            Open in Google Sheets
          </a>
        </span>
      ) : null}
      <Menu
        align={align}
        disabled={cannotExport || !!busy}
        onSelect={pick}
        items={items.map((f) => {
          const Icon = FORMAT_ICONS[f];
          return {
            id: f,
            label: EXPORT_FORMAT_LABELS[f],
            icon: (
              <span style={ICON_STYLE}>
                <Icon />
              </span>
            ),
          };
        })}
        trigger={({ open }) => (
          <Button
            variant="secondary"
            // While exporting the button stays focusable (so focus can come
            // back to it from the menu) but can't be used: aria-disabled,
            // a loading button ignores clicks, and the menu won't open.
            disabled={cannotExport}
            aria-disabled={busy ? true : undefined}
            loading={!!busy}
            leading={busy ? undefined : <DownloadIcon />}
            trailing={<ChevronIcon />}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => {
              // Opening: drop stale messages and start fetching jsPDF so it's
              // ready by the time PDF is picked.
              if (open) return;
              setError(null);
              setSheetUrl(null);
              if (items.includes("pdf")) void preloadPdfLib();
            }}
          >
            {busy ? BUSY_LABEL[busy] : label}
          </Button>
        )}
      />
    </div>
  );
}
