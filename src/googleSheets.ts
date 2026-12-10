// Google Sheets export — thin wrapper over the orcaagents endpoints. Tokens are
// held in auth-go's vault; the sub-app never sees them. If the user hasn't
// connected yet, exportToGoogleSheets runs Google's consent screen in a tab,
// polls until the vault reports the credential is stored, then creates the
// spreadsheet and opens it in that same tab.
//
// Browsers only allow a new tab straight after a click, so open it before
// any `await` with openGoogleSheetsWindow() and pass it as `target`.
// <ExportMenu> does that for you and hands the tab to its handler:
//
//   // Any HttpClient — an object with get/post/put/delete that rejects on
//   // non-2xx — e.g. one built from the app's orcaFetch helpers:
//   const http = { get: orcaGet, post: orcaPost, put: orcaPut, delete: orcaDelete };
//
//   <ExportMenu
//     …
//     onExportGoogleSheets={(payload, { window, signal }) =>
//       exportToGoogleSheets(http, payload, { target: window, signal })}
//   />

import type { ExportPayload } from "./exportFormats";
import type { HttpClient } from "./httpClient";

export interface GoogleSheetsStatus {
  connected: boolean;
  email?: string;
}

export interface GoogleSheetsExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
}

export interface ConnectGoogleSheetsOptions {
  /**
   * The tab to run Google's consent screen in (and, for exportToGoogleSheets,
   * to show the new spreadsheet in). Open it with openGoogleSheetsWindow() in
   * the click handler, before any `await`. Without it a new tab is opened
   * here, which the browser blocks if the click was too long ago.
   */
  target?: Window | null;
  /** Aborting closes the tab and rejects with an AbortError. */
  signal?: AbortSignal;
  timeoutMs?: number;
  pollMs?: number;
  /** How long a closed tab may still deliver the grant before it counts as cancelled. */
  closedGraceMs?: number;
}

/** What the orcaagents export endpoint accepts; checked before uploading. */
export const GOOGLE_SHEETS_LIMITS = {
  maxRows: 50_000,
  maxColumns: 200,
  maxCellLength: 32_768,
  maxBodyBytes: 10 * 1024 * 1024,
} as const;

interface AuthorizeResponse {
  authorizationUrl: string;
}

// Google OAuth consent + Google logo can take a moment on first render; 2 min
// is generous enough to cover slow typing of credentials without hanging
// forever if the tab is closed silently.
const CONNECT_TIMEOUT_MS = 2 * 60 * 1000;
const CONNECT_POLL_MS = 1500;
// The tab may close (or look closed, once a cross-origin page cuts the
// opener) a moment before the vault has the credential, so a closed tab
// only means "cancelled" if no grant arrives within this window.
const CLOSED_GRACE_MS = 5000;
// Status-check failures in a row before giving up: one is a network blip,
// several mean something is really wrong (e.g. the session expired).
const MAX_POLL_FAILURES = 3;

const AUTH_HOST = "accounts.google.com";
const SHEETS_HOST = "docs.google.com";

export function fetchGoogleSheetsStatus(http: HttpClient): Promise<GoogleSheetsStatus> {
  return http.get<GoogleSheetsStatus>("/orcaagents/googlesheets/oauth2/status");
}

export function disconnectGoogleSheets(http: HttpClient): Promise<void> {
  return http.delete<void>("/orcaagents/googlesheets/oauth2/disconnect");
}

/**
 * Opens a blank tab for the Google Sheets flow. Call it synchronously in the
 * click handler — browsers block tabs opened later. Returns null if the
 * browser blocked it anyway. The tab can't reach back into this page.
 */
export function openGoogleSheetsWindow(): Window | null {
  const tab = window.open("about:blank", "_blank");
  if (!tab) return null;
  tab.opener = null;
  try {
    tab.document.title = "Google Sheets";
    tab.document.body.textContent = "Preparing your Google Sheet…";
  } catch {
    // Not fatal: the tab just stays blank until it's navigated.
  }
  return tab;
}

// The server is trusted, but a misconfigured one must not get a javascript:
// URL or a look-alike page opened in a tab the user trusts.
function checkUrl(raw: string, host: string, what: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`The server sent an invalid ${what}.`);
  }
  if (url.protocol !== "https:" || url.hostname !== host) {
    throw new Error(`The server sent an unexpected ${what} (${url.protocol}//${url.hostname}).`);
  }
  return raw;
}

function checkPayload({ title, headers, rows }: ExportPayload): ExportPayload {
  const L = GOOGLE_SHEETS_LIMITS;
  const n = (v: number) => v.toLocaleString("en-US");
  if (rows.length > L.maxRows) {
    throw new Error(`Too many rows for Google Sheets (${n(rows.length)}, max ${n(L.maxRows)}). Export as CSV instead.`);
  }
  const columns = rows.reduce((w, r) => Math.max(w, r.length), headers.length);
  if (columns > L.maxColumns) {
    throw new Error(`Too many columns for Google Sheets (${n(columns)}, max ${n(L.maxColumns)}).`);
  }
  const tooLong = (cells: string[]) => cells.some((c) => c.length > L.maxCellLength);
  if (tooLong(headers) || rows.some(tooLong)) {
    throw new Error(`A cell is too long for Google Sheets (max ${n(L.maxCellLength)} characters).`);
  }
  // Built explicitly so fields added to ExportPayload later don't change the
  // request the endpoint receives.
  const body = { title, headers, rows };
  const bytes = new TextEncoder().encode(JSON.stringify(body)).length;
  if (bytes > L.maxBodyBytes) {
    const mb = (b: number) => (b / (1024 * 1024)).toFixed(1);
    throw new Error(`Too much data for Google Sheets (${mb(bytes)} MB, max ${mb(L.maxBodyBytes)} MB). Export as CSV instead.`);
  }
  return body;
}

function abortError(): DOMException {
  return new DOMException("Google Sheets export cancelled.", "AbortError");
}

export function isAbortError(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { name?: unknown }).name === "AbortError";
}

class DeadlineError extends Error {}

/** Settles with `p`, unless the signal aborts or the deadline (epoch ms) passes first. */
function race<T>(p: Promise<T>, signal?: AbortSignal, deadline?: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer =
      deadline === undefined
        ? undefined
        : setTimeout(() => settle(() => reject(new DeadlineError())), Math.max(0, deadline - Date.now()));
    const onAbort = () => settle(() => reject(abortError()));
    signal?.addEventListener("abort", onAbort, { once: true });
    function settle(finish: () => void) {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      finish();
    }
    p.then(
      (v) => settle(() => resolve(v)),
      (e) => settle(() => reject(e)),
    );
  });
}

const sleep = (ms: number, signal?: AbortSignal) =>
  race(new Promise<void>((r) => setTimeout(r, ms)), signal);

// One consent flow at a time: a second export while the first is still
// connecting waits for it instead of opening another consent screen (and
// creating a second spreadsheet when both see the grant).
let inflight: Promise<void> | null = null;

/**
 * Runs Google's consent screen in a tab and resolves once the credential
 * appears in the vault. Rejects if the tab closes and no credential arrives
 * within the grace period, if the status check keeps failing, on timeout, or
 * on abort. A tab passed as `target` is left open on success (exportToGoogleSheets
 * shows the sheet in it); a tab opened here is closed.
 */
export async function connectGoogleSheets(http: HttpClient, options: ConnectGoogleSheetsOptions = {}): Promise<void> {
  if (inflight) {
    try {
      return await race(inflight, options.signal);
    } catch (e) {
      // The other flow was aborted by its own caller, not by us: run ours.
      if (!isAbortError(e) || options.signal?.aborted) throw e;
    }
  }
  const run = runConnect(http, options);
  inflight = run;
  const clear = () => {
    if (inflight === run) inflight = null;
  };
  run.then(clear, clear);
  return run;
}

async function runConnect(
  http: HttpClient,
  {
    target,
    signal,
    timeoutMs = CONNECT_TIMEOUT_MS,
    pollMs = CONNECT_POLL_MS,
    closedGraceMs = CLOSED_GRACE_MS,
  }: ConnectGoogleSheetsOptions,
): Promise<void> {
  const res = await race(http.get<AuthorizeResponse>("/orcaagents/googlesheets/oauth2/authorize"), signal);
  const url = checkUrl(res.authorizationUrl, AUTH_HOST, "sign-in address");

  const tab = target ?? openGoogleSheetsWindow();
  if (!tab) throw new Error("Popup blocked — allow popups for this site to connect Google Sheets.");
  if (tab.closed) throw new Error("Google Sheets connection cancelled.");
  tab.location.href = url;

  const deadline = Date.now() + timeoutMs;
  const timedOut = (cause: unknown) => new Error("Google Sheets connection timed out.", { cause });
  let closedAt: number | null = null;
  let failures = 0;
  let lastError: unknown;
  try {
    for (;;) {
      if (Date.now() >= deadline) throw timedOut(lastError);
      await sleep(Math.min(pollMs, deadline - Date.now()), signal);
      // Poll the vault directly — the tab posts no message to us and may be
      // cross-origin after the Google redirect, so tab.closed is only a hint.
      try {
        const status = await race(fetchGoogleSheetsStatus(http), signal, deadline);
        failures = 0;
        lastError = undefined;
        if (status.connected) {
          if (!target) tab.close();
          return;
        }
      } catch (e) {
        if (e instanceof DeadlineError) throw timedOut(lastError);
        if (isAbortError(e)) throw e;
        lastError = e;
        if (++failures >= MAX_POLL_FAILURES) {
          const reason = e instanceof Error ? e.message : String(e);
          throw new Error(`Couldn't check the Google Sheets connection: ${reason}`, { cause: e });
        }
      }
      if (tab.closed) {
        closedAt ??= Date.now();
        if (Date.now() - closedAt >= closedGraceMs) {
          throw new Error("Google Sheets connection cancelled.", { cause: lastError });
        }
      }
    }
  } catch (e) {
    tab.close();
    throw e;
  }
}

/**
 * Connects if needed, creates the spreadsheet, and — when given a `target`
 * tab — shows it there. On failure the target tab is closed.
 */
export async function exportToGoogleSheets(
  http: HttpClient,
  payload: ExportPayload,
  options: ConnectGoogleSheetsOptions = {},
): Promise<GoogleSheetsExportResult> {
  const { target, signal } = options;
  try {
    const body = checkPayload(payload);
    const status = await race(fetchGoogleSheetsStatus(http), signal);
    if (!status.connected) await connectGoogleSheets(http, options);
    const res = await race(http.post<GoogleSheetsExportResult>("/orcaagents/googlesheets/export", body), signal);
    checkUrl(res.spreadsheetUrl, SHEETS_HOST, "spreadsheet address");
    if (target && !target.closed) target.location.href = res.spreadsheetUrl;
    return res;
  } catch (e) {
    target?.close();
    throw e;
  }
}
