// Google Sheets export — thin wrapper over the orcaagents endpoints. Tokens are
// held in auth-go's vault; the sub-app never sees them. If the user hasn't
// connected yet, exportToGoogleSheets opens the Google consent popup inline,
// polls until the vault reports the credential is stored, then creates the
// spreadsheet and returns its URL so the caller can open it.
//
// Pair with <ExportMenu onExportGoogleSheets>:
//
//   onExportGoogleSheets={async (payload) => {
//     const res = await exportToGoogleSheets(orcaFetch, payload);
//     window.open(res.spreadsheetUrl, "_blank", "noopener,noreferrer");
//   }}

import type { ExportPayload } from "./ExportMenu";
import type { HttpClient } from "./UsersAccess";

export interface GoogleSheetsStatus {
  connected: boolean;
  email?: string;
}

export interface GoogleSheetsExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
}

interface AuthorizeResponse {
  authorizationUrl: string;
}

// Google OAuth consent + Google logo can take a moment on first render; 2 min
// is generous enough to cover slow typing of credentials without hanging
// forever if the popup is closed silently.
const CONNECT_TIMEOUT_MS = 2 * 60 * 1000;
const CONNECT_POLL_MS = 1500;

export function fetchGoogleSheetsStatus(http: HttpClient): Promise<GoogleSheetsStatus> {
  return http.get<GoogleSheetsStatus>("/orcaagents/googlesheets/oauth2/status");
}

export function disconnectGoogleSheets(http: HttpClient): Promise<void> {
  return http.delete<void>("/orcaagents/googlesheets/oauth2/disconnect");
}

async function fetchAuthorizeUrl(http: HttpClient): Promise<string> {
  const res = await http.get<AuthorizeResponse>("/orcaagents/googlesheets/oauth2/authorize");
  return res.authorizationUrl;
}

function createSpreadsheet(http: HttpClient, payload: ExportPayload): Promise<GoogleSheetsExportResult> {
  return http.post<GoogleSheetsExportResult>("/orcaagents/googlesheets/export", payload);
}

// Opens the OAuth popup (centered) and resolves once the credential appears in
// the vault — or the popup closes without one, in which case it rejects.
export async function connectGoogleSheets(
  http: HttpClient,
  { timeoutMs = CONNECT_TIMEOUT_MS, pollMs = CONNECT_POLL_MS }: { timeoutMs?: number; pollMs?: number } = {},
): Promise<void> {
  const url = await fetchAuthorizeUrl(http);

  const w = 520;
  const h = 640;
  const left = window.screenX + Math.max(0, Math.floor((window.outerWidth - w) / 2));
  const top = window.screenY + Math.max(0, Math.floor((window.outerHeight - h) / 2));
  const popup = window.open(url, "google-sheets-oauth", `width=${w},height=${h},left=${left},top=${top}`);
  if (!popup) {
    throw new Error("Popup blocked — allow popups for this site to connect Google Sheets.");
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    // Poll the vault directly — the popup posts no message to us and may be
    // cross-origin after the Google redirect, so popup.closed is only a hint.
    try {
      const status = await fetchGoogleSheetsStatus(http);
      if (status.connected) {
        popup.close();
        return;
      }
    } catch {
      // network blips are expected mid-flow; keep polling until the deadline.
    }
    if (popup.closed) {
      // One more check in case the token landed just before the user closed
      // the window (common on mobile).
      const status = await fetchGoogleSheetsStatus(http).catch(() => null);
      if (status?.connected) return;
      throw new Error("Google Sheets connection cancelled.");
    }
  }
  popup.close();
  throw new Error("Google Sheets connection timed out.");
}

// Top-level entry: connects if needed, then creates the sheet.
export async function exportToGoogleSheets(
  http: HttpClient,
  payload: ExportPayload,
  options?: { timeoutMs?: number; pollMs?: number },
): Promise<GoogleSheetsExportResult> {
  const status = await fetchGoogleSheetsStatus(http);
  if (!status.connected) {
    await connectGoogleSheets(http, options);
  }
  return createSpreadsheet(http, payload);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
