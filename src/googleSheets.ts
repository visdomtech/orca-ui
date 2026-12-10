// Google Sheets export — thin wrapper over the orcaagents endpoints. Tokens are
// held in auth-go's vault; the sub-app never sees them. If the user hasn't
// connected yet, exportToGoogleSheets opens the Google consent popup inline,
// polls until the vault reports the credential is stored, then creates the
// spreadsheet and returns its URL so the caller can open it.
//
// Pair with <ExportMenu onExportGoogleSheets>:
//
//   // Any HttpClient — an object with get/post/put/delete that rejects on
//   // non-2xx — e.g. one built from the app's orcaFetch helpers:
//   const http = { get: orcaGet, post: orcaPost, put: orcaPut, delete: orcaDelete };
//
//   onExportGoogleSheets={async (payload) => {
//     const res = await exportToGoogleSheets(http, payload);
//     window.open(res.spreadsheetUrl, "_blank", "noopener,noreferrer");
//   }}

import type { ExportPayload } from "./exportFormats";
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
// The popup may close (or look closed, once a cross-origin page cuts the
// opener) a moment before the vault has the credential, so a closed popup
// only means "cancelled" if no grant arrives within this window.
const CLOSED_GRACE_MS = 5000;
// Status-check failures in a row before giving up: one is a network blip,
// several mean something is really wrong (e.g. the session expired).
const MAX_POLL_FAILURES = 3;

export interface ConnectGoogleSheetsOptions {
  timeoutMs?: number;
  pollMs?: number;
  closedGraceMs?: number;
}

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
// the vault. Rejects if the popup closes and no credential arrives within the
// grace period, if the status check keeps failing, or on timeout.
export async function connectGoogleSheets(
  http: HttpClient,
  {
    timeoutMs = CONNECT_TIMEOUT_MS,
    pollMs = CONNECT_POLL_MS,
    closedGraceMs = CLOSED_GRACE_MS,
  }: ConnectGoogleSheetsOptions = {},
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
  let closedAt: number | null = null;
  let failures = 0;
  let lastError: unknown;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    // Poll the vault directly — the popup posts no message to us and may be
    // cross-origin after the Google redirect, so popup.closed is only a hint.
    try {
      const status = await fetchGoogleSheetsStatus(http);
      failures = 0;
      lastError = undefined;
      if (status.connected) {
        popup.close();
        return;
      }
    } catch (e) {
      lastError = e;
      if (++failures >= MAX_POLL_FAILURES) {
        popup.close();
        const reason = e instanceof Error ? e.message : String(e);
        throw new Error(`Couldn't check the Google Sheets connection: ${reason}`, { cause: e });
      }
    }
    if (popup.closed) {
      closedAt ??= Date.now();
      if (Date.now() - closedAt >= closedGraceMs) {
        throw new Error("Google Sheets connection cancelled.", { cause: lastError });
      }
    }
  }
  popup.close();
  throw new Error("Google Sheets connection timed out.", { cause: lastError });
}

// Top-level entry: connects if needed, then creates the sheet.
export async function exportToGoogleSheets(
  http: HttpClient,
  payload: ExportPayload,
  options?: ConnectGoogleSheetsOptions,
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
