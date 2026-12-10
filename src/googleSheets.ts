// Google Sheets export — thin wrapper over the orcaagents endpoints. Tokens are
// held in auth-go's vault; the sub-app never sees them. If the user hasn't
// connected yet, exportToGoogleSheets runs Google's consent screen in a tab,
// polls until the vault reports the credential is stored, then creates the
// spreadsheet and opens it in that same tab.
//
// Browsers only allow a new tab straight after a click, so open it before
// any `await` with openGoogleSheetsTab() and pass it as `tab`. <ExportMenu>
// does that for you and hands the tab (and an abort signal) to its handler,
// in the shape these options take:
//
//   // Any HttpClient — an object with get/post/put/delete that rejects on
//   // non-2xx — e.g. one built from the app's orcaFetch helpers:
//   const http = { get: orcaGet, post: orcaPost, put: orcaPut, delete: orcaDelete };
//
//   <ExportMenu
//     …
//     onExportGoogleSheets={(payload, context) => exportToGoogleSheets(http, payload, context)}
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
  /** Whether the new sheet was opened in the given tab. If not, show `spreadsheetUrl` as a link. */
  shownInTab: boolean;
}

/** What the export endpoint answers. */
interface SheetResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
}

export interface ConnectGoogleSheetsOptions {
  /**
   * The tab to run Google's consent screen in (and, for exportToGoogleSheets,
   * to show the new spreadsheet in). Open it with openGoogleSheetsTab() in the
   * click handler, before any `await`. Without it a new tab is opened here,
   * which the browser blocks if the click was too long ago.
   */
  tab?: Window | null;
  /** Aborting closes the tab and rejects with an AbortError. */
  signal?: AbortSignal;
  /** How long to wait for the user to finish Google's consent screen. */
  timeoutMs?: number;
  pollMs?: number;
  /** How long a closed tab may still deliver the grant before it counts as cancelled. */
  closedGraceMs?: number;
  /** How long any single request may take. */
  requestTimeoutMs?: number;
}

/** What the orcaagents export endpoint accepts; checked before uploading. */
export const GOOGLE_SHEETS_LIMITS = {
  maxRows: 50_000,
  maxColumns: 200,
  /** In UTF-8 bytes, as the endpoint counts them. */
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
// Creating and filling a large sheet takes a while; a request that hasn't
// answered in a minute isn't going to.
const REQUEST_TIMEOUT_MS = 60_000;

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
export function openGoogleSheetsTab(): Window | null {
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

function parseUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function isOn(url: URL, host: string): boolean {
  return url.protocol === "https:" && url.hostname === host && !url.port && !url.username && !url.password;
}

// The server is trusted, but a misconfigured one must not get a javascript:
// URL or a look-alike page opened in a tab the user trusts.
function checkUrl(raw: unknown, host: string, what: string): string {
  const url = parseUrl(raw);
  if (!url) throw new Error(`The server sent an invalid ${what}.`);
  if (!isOn(url, host)) throw new Error(`The server sent an unexpected ${what} (${url.protocol}//${url.host}).`);
  return url.href;
}

/** Whether `url` is a Google Sheets address (https, docs.google.com, nothing odd). */
export function isGoogleSheetsUrl(url: unknown): boolean {
  const parsed = parseUrl(url);
  return !!parsed && isOn(parsed, SHEETS_HOST);
}

const utf8 = new TextEncoder();

function checkPayload({ title, headers, rows }: ExportPayload): ExportPayload {
  const L = GOOGLE_SHEETS_LIMITS;
  const n = (v: number) => v.toLocaleString("en-US");
  if (!title.trim()) throw new Error("A Google Sheets export needs a title.");
  if (headers.length === 0 && rows.length === 0) throw new Error("There's nothing to export.");
  if (rows.length > L.maxRows) {
    throw new Error(`Too many rows for Google Sheets (${n(rows.length)}, max ${n(L.maxRows)}). Export as CSV instead.`);
  }
  const columns = rows.reduce((w, r) => Math.max(w, r.length), headers.length);
  if (columns > L.maxColumns) {
    throw new Error(`Too many columns for Google Sheets (${n(columns)}, max ${n(L.maxColumns)}).`);
  }
  // A UTF-8 character is at most 3 bytes per UTF-16 unit, so only long cells
  // need encoding. Meanwhile sum an upper bound for the body size: in JSON a
  // unit takes at most 6 bytes (a control character becomes \u00XX).
  // Plus brackets and commas: 3 per row, and the fixed keys around it all.
  let bound = title.length * 6 + rows.length * 3 + 64;
  const tooLong = (cells: string[]) =>
    cells.some((c) => {
      bound += c.length * 6 + 8;
      return c.length * 3 > L.maxCellLength && utf8.encode(c).length > L.maxCellLength;
    });
  if (tooLong(headers) || rows.some(tooLong)) {
    throw new Error(`A cell is too long for Google Sheets (max ${n(L.maxCellLength)} bytes).`);
  }
  // Built explicitly so fields added to ExportPayload later don't change the
  // request the endpoint receives.
  const body = { title, headers, rows };
  if (bound > L.maxBodyBytes) {
    const bytes = utf8.encode(JSON.stringify(body)).length;
    if (bytes > L.maxBodyBytes) {
      const mb = (b: number) => (b / (1024 * 1024)).toFixed(1);
      throw new Error(
        `Too much data for Google Sheets (${mb(bytes)} MB, max ${mb(L.maxBodyBytes)} MB). Export as CSV instead.`,
      );
    }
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
    if (signal?.aborted) {
      p.catch(() => undefined); // abandoned: don't let its rejection go unhandled
      return reject(abortError());
    }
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

type Step = "authorize" | "status" | "export";

/** A request that gives up after `ms` (and on abort). The error's cause names the step. */
async function request<T>(step: Step, p: Promise<T>, signal: AbortSignal | undefined, ms: number): Promise<T> {
  try {
    return await race(p, signal, Date.now() + ms);
  } catch (e) {
    if (!(e instanceof DeadlineError)) throw e;
    const cause = { step, timeoutMs: ms };
    // The request can't be cancelled, so the server may still create the
    // sheet: a blind retry would make a second one.
    if (step === "export") {
      throw new Error(
        "Google Sheets is taking too long. The spreadsheet may still appear in your Google Drive — check there before trying again.",
        { cause },
      );
    }
    throw new Error("Google Sheets didn't respond in time — please try again.", { cause });
  }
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
 * on abort. A tab opened here is closed either way. A `tab` passed in is
 * closed on failure; on success it's left open on about:blank (so
 * exportToGoogleSheets can show the sheet in it) and the caller owns it.
 *
 * A call made while another is still connecting waits for that one instead:
 * its own `tab` stays blank meanwhile, and its timing options don't apply.
 */
export async function connectGoogleSheets(http: HttpClient, options: ConnectGoogleSheetsOptions = {}): Promise<void> {
  try {
    while (inflight) {
      try {
        return await race(inflight, options.signal);
      } catch (e) {
        // The other flow was aborted by its own caller, not by us: look again
        // (another joiner may have started one already), else run ours.
        if (!isAbortError(e) || options.signal?.aborted) throw e;
      }
    }
    const run = runConnect(http, options);
    inflight = run;
    const clear = () => {
      if (inflight === run) inflight = null;
    };
    run.then(clear, clear);
    return await run;
  } catch (e) {
    options.tab?.close();
    throw e;
  }
}

async function runConnect(
  http: HttpClient,
  {
    tab: given,
    signal,
    timeoutMs = CONNECT_TIMEOUT_MS,
    pollMs = CONNECT_POLL_MS,
    closedGraceMs = CLOSED_GRACE_MS,
    requestTimeoutMs = REQUEST_TIMEOUT_MS,
  }: ConnectGoogleSheetsOptions,
): Promise<void> {
  const res = await request(
    "authorize",
    http.get<AuthorizeResponse>("/orcaagents/googlesheets/oauth2/authorize"),
    signal,
    requestTimeoutMs,
  );
  const url = checkUrl(res?.authorizationUrl, AUTH_HOST, "sign-in address");

  const tab = given ?? openGoogleSheetsTab();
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
          if (!given) tab.close();
          // Leave the "connected" page, which closes itself after a moment,
          // so the tab is still there to show the new sheet.
          else if (!tab.closed) tab.location.replace("about:blank");
          return;
        }
      } catch (e) {
        if (e instanceof DeadlineError) throw timedOut(lastError);
        if (isAbortError(e) && signal?.aborted) throw e;
        lastError = e;
        console.warn("Google Sheets status check failed", { attempt: failures + 1, error: e });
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
 * Connects if needed, creates the spreadsheet, and — when given a `tab` —
 * shows it there. On failure that tab is closed. If the tab is gone by the
 * time the sheet exists (or none was given), nothing opens it: the result
 * has `shownInTab: false`, so show `spreadsheetUrl` as a link (ExportMenu does).
 */
export async function exportToGoogleSheets(
  http: HttpClient,
  payload: ExportPayload,
  options: ConnectGoogleSheetsOptions = {},
): Promise<GoogleSheetsExportResult> {
  const { tab, signal, requestTimeoutMs = REQUEST_TIMEOUT_MS } = options;
  try {
    const body = checkPayload(payload);
    const status = await request("status", fetchGoogleSheetsStatus(http), signal, requestTimeoutMs);
    if (!status.connected) await connectGoogleSheets(http, options);
    const res = await request(
      "export",
      http.post<SheetResponse>("/orcaagents/googlesheets/export", body),
      signal,
      requestTimeoutMs,
    );
    const spreadsheetUrl = checkUrl(res?.spreadsheetUrl, SHEETS_HOST, "spreadsheet address");
    const shownInTab = !!tab && !tab.closed;
    if (shownInTab) tab.location.href = spreadsheetUrl;
    return { spreadsheetId: res.spreadsheetId, spreadsheetUrl, shownInTab };
  } catch (e) {
    tab?.close();
    throw e;
  }
}
