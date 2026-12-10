// `@doublefin/orca-ui/export-menu`: the Export ▾ menu and the helpers behind
// it. A separate entry because PDF export needs jsPDF, an optional peer
// dependency: apps that import this install `jspdf` and `jspdf-autotable`;
// apps that don't, never pull them in.

export { ExportMenu } from "./ExportMenu";
export type { ExportGoogleSheetsContext, ExportGoogleSheetsResult, ExportMenuProps } from "./ExportMenu";
export { exportErrorMessage } from "./exportErrors";
export {
  EXPORT_FORMAT_LABELS,
  exportCsv,
  exportJson,
  exportPdf,
  PDF_MAX_ROWS,
  preloadPdfLib,
  sanitizeFilename,
  toCsv,
  toJson,
} from "./exportFormats";
export type { ExportFormat, ExportPayload, ExportRows } from "./exportFormats";
export {
  connectGoogleSheets,
  disconnectGoogleSheets,
  exportToGoogleSheets,
  fetchGoogleSheetsStatus,
  GOOGLE_SHEETS_LIMITS,
  isAbortError,
  isGoogleSheetsUrl,
  openGoogleSheetsTab,
} from "./googleSheets";
export type { ConnectGoogleSheetsOptions, GoogleSheetsExportResult, GoogleSheetsStatus } from "./googleSheets";
export type { HttpClient } from "./httpClient";
