// Reusable "Export ▾" dropdown. Pure presentation + client-side generators
// for CSV / JSON / PDF; server-side formats (Google Sheets) are plugged in via
// an optional handler prop (see `exportToGoogleSheets` in ./googleSheets).
//
// Data access:
//   • `rows` may be a plain array (eager) or a function returning either rows
//     or a Promise of rows (lazy). Lazy lets callers skip serialization work
//     until the user actually picks a format.
//
// Which items appear:
//   • `formats` prop overrides the default order.
//   • If omitted: csv, json, pdf, and gsheet when `onExportGoogleSheets` is set.
//   • gsheet is silently dropped when the handler isn't wired.
//
// Styling is inline rather than Tailwind: inside Orca the host's unlayered CSS
// beats Tailwind utilities, and inline styles render the same in every app.

import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";

import { exportCsv, exportJson, exportPdf, resolveRows } from "./exportFormats";

export type ExportFormat = "csv" | "json" | "pdf" | "gsheet";

export interface ExportPayload {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface ExportMenuProps {
  title: string;
  headers: string[];
  rows: string[][] | (() => string[][] | Promise<string[][]>);
  /** Which formats to show. Defaults to [csv, json, pdf, gsheet-if-wired]. */
  formats?: ExportFormat[];
  /** Server-side Google Sheets exporter. Omit to hide the Sheets option. */
  onExportGoogleSheets?: (payload: ExportPayload) => Promise<void>;
  /**
   * Called when an export fails. When set, the host owns showing the error
   * (e.g. in a toast) and the menu doesn't show it inline. Failures are also
   * logged with console.error either way.
   */
  onError?: (error: unknown, format: ExportFormat) => void;
  /** Trigger-button label. Default "Export". */
  label?: string;
  className?: string;
  disabled?: boolean;
}

const FORMAT_LABELS: Record<ExportFormat, string> = {
  csv: "CSV",
  json: "JSON",
  pdf: "PDF",
  gsheet: "Google Sheets",
};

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

// Spins with SVG's own animation, so it needs no keyframes stylesheet.
function Spinner() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 12 12"
          to="360 12 12"
          dur="1s"
          repeatCount="indefinite"
        />
      </path>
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

// Dog-eared document, with a subtle "PDF" wordmark would be heavier than it's
// worth at 18px — the shape alone reads as "file".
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

// --- Styles

const S = {
  root: { position: "relative", display: "inline-block" },
  row: { display: "flex", alignItems: "center", gap: 12 },
  error: { fontSize: 12, lineHeight: "16px", color: "#E74C3C" },
  trigger: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    borderRadius: 8,
    border: "1px solid #E2E6EE",
    background: "#fff",
    padding: "8px 14px",
    font: "inherit",
    fontSize: 14,
    lineHeight: "20px",
    fontWeight: 600,
    color: "#1B2A4A",
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    cursor: "pointer",
    transition: "background-color 150ms, border-color 150ms",
  },
  triggerHover: { background: "#F5F6FA", borderColor: "#C7D2E1" },
  triggerDisabled: { cursor: "not-allowed", opacity: 0.6 },
  triggerIcon: { display: "flex", alignItems: "center", color: "#5B6478" },
  chevron: { display: "flex", alignItems: "center", color: "#9AA7BD" },
  menu: {
    position: "absolute",
    right: 0,
    top: "100%",
    zIndex: 40,
    marginTop: 8,
    width: 224,
    overflow: "hidden",
    borderRadius: 12,
    border: "1px solid #E2E6EE",
    background: "#fff",
    padding: 4,
    boxShadow:
      "0 0 0 1px rgb(0 0 0 / 0.05), 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
  },
  item: {
    display: "flex",
    width: "100%",
    alignItems: "center",
    gap: 12,
    borderRadius: 8,
    border: "none",
    background: "transparent",
    padding: "8px 12px",
    textAlign: "left",
    font: "inherit",
    fontSize: 14,
    lineHeight: "20px",
    color: "#1B2A4A",
    cursor: "pointer",
    transition: "background-color 150ms",
  },
  itemHover: { background: "#F5F6FA" },
  itemIcon: { display: "flex", width: 20, height: 20, alignItems: "center", justifyContent: "center", color: "#5B6478" },
  itemLabel: { fontWeight: 500 },
} satisfies Record<string, CSSProperties>;

export function ExportMenu({
  title,
  headers,
  rows,
  formats,
  onExportGoogleSheets,
  onError,
  label = "Export",
  className,
  disabled,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoverTrigger, setHoverTrigger] = useState(false);
  const [hoverItem, setHoverItem] = useState<ExportFormat | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Available items: honor `formats` prop; drop gsheet when there's no handler.
  const defaults: ExportFormat[] = ["csv", "json", "pdf"];
  if (onExportGoogleSheets) defaults.push("gsheet");
  const items = (formats ?? defaults).filter((f) => f !== "gsheet" || !!onExportGoogleSheets);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = async (format: ExportFormat) => {
    setOpen(false);
    setBusy(format);
    setError(null);
    try {
      const resolvedRows = await resolveRows(rows);
      const payload: ExportPayload = { title, headers, rows: resolvedRows };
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
        case "gsheet":
          if (!onExportGoogleSheets) {
            throw new Error("Google Sheets handler not provided");
          }
          await onExportGoogleSheets(payload);
          break;
      }
    } catch (e) {
      console.error("ExportMenu export failed", { format, error: e });
      if (onError) onError(e, format);
      else setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const triggerDisabled = disabled || !!busy;
  const triggerStyle: CSSProperties = {
    ...S.trigger,
    ...(hoverTrigger && !triggerDisabled ? S.triggerHover : null),
    ...(triggerDisabled ? S.triggerDisabled : null),
  };

  return (
    <div ref={menuRef} className={className} style={S.root}>
      <div style={S.row}>
        {error ? (
          <span role="alert" style={S.error}>
            {error}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => {
            if (busy) return;
            if (!open) setError(null);
            setOpen(!open);
          }}
          onMouseEnter={() => setHoverTrigger(true)}
          onMouseLeave={() => setHoverTrigger(false)}
          disabled={triggerDisabled}
          style={triggerStyle}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <span style={S.triggerIcon}>{busy ? <Spinner /> : <DownloadIcon />}</span>
          <span>{busy ? BUSY_LABEL[busy] : label}</span>
          <span style={S.chevron}>
            <ChevronIcon />
          </span>
        </button>
      </div>
      {open ? (
        <div role="menu" style={S.menu}>
          {items.map((f) => {
            const Icon = FORMAT_ICONS[f];
            return (
              <button
                key={f}
                type="button"
                role="menuitem"
                onClick={() => run(f)}
                onMouseEnter={() => setHoverItem(f)}
                onMouseLeave={() => setHoverItem((h) => (h === f ? null : h))}
                style={{ ...S.item, ...(hoverItem === f ? S.itemHover : null) }}
              >
                <span style={S.itemIcon}>
                  <Icon />
                </span>
                <span style={S.itemLabel}>{FORMAT_LABELS[f]}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
