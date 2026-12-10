// Client-side generators behind <ExportMenu>: CSV, JSON and PDF downloads.
// Also usable on their own, e.g. for a single "Download CSV" button.

import { LIGHT_SURFACE } from "./palette";

export type ExportFormat = "csv" | "json" | "pdf" | "gsheet";

/** How each format is named in the UI. */
export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  csv: "CSV",
  json: "JSON",
  pdf: "PDF",
  gsheet: "Google Sheets",
};

/**
 * What every format receives. Cells are strings: the Google Sheets endpoint
 * takes `string[][]` and writes each cell as text, and CSV is text anyway.
 */
export interface ExportPayload {
  title: string;
  headers: string[];
  rows: string[][];
}

/** Rows as an array, or a (possibly async) function called only on export. */
export type ExportRows = string[][] | (() => string[][] | Promise<string[][]>);

/** More rows than this makes jsPDF freeze the page for seconds. */
export const PDF_MAX_ROWS = 5000;

// Above this many rows JSON is written without indentation (half the size).
const JSON_PRETTY_MAX_ROWS = 1000;

// Long enough for any browser to start the download, including "ask where to
// save" flows that read the blob late (FileSaver.js uses 40 s too).
const REVOKE_URL_AFTER_MS = 40_000;

export async function resolveRows(rows: ExportRows): Promise<string[][]> {
  return typeof rows === "function" ? await rows() : rows;
}

/** A file name that's safe on every OS browsers run on; "export" if nothing usable is left. */
export function sanitizeFilename(title: string): string {
  const printable = [...title].filter((c) => c.charCodeAt(0) > 31 && c.charCodeAt(0) !== 127).join("");
  const name = printable
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/\s+/g, "_")
    .replace(/^\.+|\.+$/g, "");
  return /^[-_.]*$/.test(name) ? "export" : name;
}

function downloadBlob(name: string, mime: string, data: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_AFTER_MS);
}

// A whole cell that is just a number, e.g. "-2", "+1.5", "-3e5".
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
// Excel/Sheets treat a cell starting with = + - @ (or their full-width forms,
// which some IMEs turn into operators), tab, CR or LF as a formula.
const FORMULA_START = /^[=+\-@\t\r\n＝＋－＠]/;

export function toCsv(headers: string[], rows: string[][]): string {
  const escape = (raw: string) => {
    // A leading quote makes a would-be formula plain text. Plain numbers are
    // left alone so negative values stay numeric.
    const cell = !PLAIN_NUMBER.test(raw) && FORMULA_START.test(raw) ? `'${raw}` : raw;
    // ';' too: Excel in locales whose list separator is ';' (ru, de, fr…)
    // splits on it, which would let a formula start mid-cell.
    const needsQuote = /[",;\r\n]/.test(cell);
    return needsQuote ? `"${cell.replace(/"/g, '""')}"` : cell;
  };
  const line = (cells: string[]) => cells.map(escape).join(",");
  return [line(headers), ...rows.map(line)].join("\r\n");
}

export async function exportCsv(payload: ExportPayload): Promise<void> {
  // The BOM tells Excel the file is UTF-8, so non-ASCII names survive.
  downloadBlob(
    `${sanitizeFilename(payload.title)}.csv`,
    "text/csv;charset=utf-8",
    `\uFEFF${toCsv(payload.headers, payload.rows)}`,
  );
}

/**
 * One key per column, all distinct: duplicate headers become "Name_2",
 * "Name_3"…, and cells past the last header get "Column N".
 */
function jsonKeys(headers: string[], width: number): string[] {
  const counts = new Map<string, number>();
  const used = new Set<string>();
  const keys: string[] = [];
  for (let i = 0; i < width; i++) {
    const base = i < headers.length ? headers[i] : `Column ${i + 1}`;
    let n = (counts.get(base) ?? 0) + 1;
    let key = n === 1 ? base : `${base}_${n}`;
    while (used.has(key)) key = `${base}_${++n}`;
    counts.set(base, n);
    used.add(key);
    keys.push(key);
  }
  return keys;
}

export function toJson(payload: ExportPayload): string {
  // Array of objects keyed by header, for readability; the raw title and
  // headers are kept at the top so consumers have context.
  const width = payload.rows.reduce((w, r) => Math.max(w, r.length), payload.headers.length);
  const keys = jsonKeys(payload.headers, width);
  // fromEntries defines own properties, so a "__proto__" header is kept as data.
  const rows = payload.rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])));
  const indent = payload.rows.length > JSON_PRETTY_MAX_ROWS ? undefined : 2;
  return JSON.stringify({ title: payload.title, headers: payload.headers, rows }, null, indent);
}

export async function exportJson(payload: ExportPayload): Promise<void> {
  downloadBlob(`${sanitizeFilename(payload.title)}.json`, "application/json", toJson(payload));
}

type PdfLib = [typeof import("jspdf"), typeof import("jspdf-autotable")];
let pdfLib: Promise<PdfLib> | null = null;

// Loads jsPDF on first use, so apps don't ship it in their main chunk. A
// failed load is forgotten, so the next call retries.
function loadPdfLib(): Promise<PdfLib> {
  if (!pdfLib) {
    pdfLib = Promise.all([import("jspdf"), import("jspdf-autotable")]);
    pdfLib.catch(() => {
      pdfLib = null;
    });
  }
  return pdfLib;
}

/**
 * Starts loading jsPDF without waiting for it — e.g. when a menu offering
 * PDF opens — so it's ready by the time PDF is picked. Never rejects.
 */
export function preloadPdfLib(): Promise<void> {
  return loadPdfLib().then(
    () => undefined,
    () => undefined,
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export async function exportPdf(payload: ExportPayload): Promise<void> {
  if (payload.rows.length > PDF_MAX_ROWS) {
    throw new Error(
      `Too many rows for a PDF (${payload.rows.length.toLocaleString("en-US")}, max ${PDF_MAX_ROWS.toLocaleString("en-US")}). Export as CSV instead.`,
    );
  }
  const [{ jsPDF }, { autoTable }] = await loadPdfLib();
  // Landscape fits the typical table shape (more columns than rows per page).
  // AutoTable handles pagination, column sizing, and page breaks for us.
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text(payload.title, 14, 15);
  autoTable(doc, {
    head: [payload.headers],
    body: payload.rows,
    startY: 20,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: hexToRgb(LIGHT_SURFACE.brand), textColor: 255 },
    alternateRowStyles: { fillColor: hexToRgb(LIGHT_SURFACE.canvas) },
  });
  doc.save(`${sanitizeFilename(payload.title)}.pdf`);
}
