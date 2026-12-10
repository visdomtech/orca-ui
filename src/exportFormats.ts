// Client-side generators behind <ExportMenu>: CSV, JSON and PDF downloads.

import type { ExportMenuProps, ExportPayload } from "./ExportMenu";

export async function resolveRows(rows: ExportMenuProps["rows"]): Promise<string[][]> {
  return typeof rows === "function" ? await rows() : rows;
}

export function sanitizeFilename(title: string): string {
  // Windows-safe + no spaces: filename-safe on every OS browsers run on.
  return title.replace(/[/\\:*?"<>|]+/g, "-").replace(/\s+/g, "_");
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
  // Revoke on a tick — Safari needs the URL alive during the click.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A whole cell that is just a number, e.g. "-2", "+1.5", "-3e5".
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

export function toCsv(headers: string[], rows: string[][]): string {
  const escape = (raw: string) => {
    // Excel/Sheets run a cell starting with = + - @ tab or CR as a formula;
    // a leading quote makes it plain text. Plain numbers are left alone so
    // negative values stay numeric.
    const cell = !PLAIN_NUMBER.test(raw) && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    // ';' too: Excel in locales whose list separator is ';' (ru, de, fr…)
    // splits on it, which would let a formula start mid-cell.
    const needsQuote = /[",;\r\n]/.test(cell);
    return needsQuote ? `"${cell.replace(/"/g, '""')}"` : cell;
  };
  const line = (cells: string[]) => cells.map(escape).join(",");
  return [line(headers), ...rows.map(line)].join("\r\n");
}

export async function exportCsv(payload: ExportPayload) {
  // The BOM tells Excel the file is UTF-8, so non-ASCII names survive.
  downloadBlob(
    `${sanitizeFilename(payload.title)}.csv`,
    "text/csv;charset=utf-8",
    `﻿${toCsv(payload.headers, payload.rows)}`,
  );
}

export async function exportJson(payload: ExportPayload) {
  // Serialize as array-of-objects keyed by header for readability. The raw
  // title and headers are kept at the top so consumers have context.
  const objs = payload.rows.map((r) => {
    const obj: Record<string, string> = {};
    payload.headers.forEach((h, i) => {
      obj[h] = r[i] ?? "";
    });
    return obj;
  });
  const body = JSON.stringify({ title: payload.title, headers: payload.headers, rows: objs }, null, 2);
  downloadBlob(`${sanitizeFilename(payload.title)}.json`, "application/json", body);
}

export async function exportPdf(payload: ExportPayload) {
  // Loaded on first use so apps don't ship jsPDF in their main chunk.
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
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
    headStyles: { fillColor: [58, 109, 240], textColor: 255 }, // Orca blue #3A6DF0
    alternateRowStyles: { fillColor: [245, 246, 250] }, // #F5F6FA
  });
  doc.save(`${sanitizeFilename(payload.title)}.pdf`);
}
