// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  connectGoogleSheets,
  disconnectGoogleSheets,
  exportToGoogleSheets,
  GOOGLE_SHEETS_LIMITS,
  isGoogleSheetsUrl,
  openGoogleSheetsTab,
} from "./googleSheets";
import type { HttpClient } from "./httpClient";

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const PAYLOAD = { title: "T", headers: ["a"], rows: [["1"]] };
const SHEET = { spreadsheetId: "s1", spreadsheetUrl: "https://docs.google.com/spreadsheets/d/s1" };
const AUTH_URL = "https://accounts.google.com/o/oauth2/auth?x=1";

type Answer = boolean | Error | "hang";

/**
 * Status answers come from `statuses` in order; the last one repeats. An Error
 * rejects that call, "hang" never settles. `onStatus` runs before each answer.
 */
function fakeHttp(statuses: Answer[], { authUrl = AUTH_URL, onStatus }: { authUrl?: string; onStatus?: (call: number) => void } = {}) {
  let i = 0;
  const http = {
    get: vi.fn(async (path: string) => {
      if (path.endsWith("/oauth2/status")) {
        const call = i++;
        onStatus?.(call);
        const answer = statuses[Math.min(call, statuses.length - 1)];
        if (answer === "hang") return new Promise(() => undefined);
        if (answer instanceof Error) throw answer;
        return { connected: answer };
      }
      if (path.endsWith("/oauth2/authorize")) return { authorizationUrl: authUrl };
      throw new Error(`unexpected GET ${path}`);
    }),
    post: vi.fn<(path: string, body?: unknown) => Promise<typeof SHEET>>(async () => SHEET),
    put: vi.fn(),
    delete: vi.fn(async () => undefined),
  };
  return http as typeof http & HttpClient;
}

function fakeTab() {
  const tab = {
    closed: false,
    opener: {} as unknown,
    location: {
      href: "about:blank",
      replace: vi.fn((url: string) => void (tab.location.href = url)),
    },
    close: vi.fn(() => void (tab.closed = true)),
  };
  return tab;
}

/** Makes window.open hand out `tab`. */
function openTab() {
  const tab = fakeTab();
  const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
  return { tab, open };
}

const asWindow = (tab: ReturnType<typeof fakeTab>) => tab as unknown as Window;
const never = <T,>() => new Promise<T>(() => undefined);

describe("openGoogleSheetsTab", () => {
  it("opens a blank tab that can't reach back into the page", () => {
    const { tab, open } = openTab();
    expect(openGoogleSheetsTab()).toBe(tab);
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tab.opener).toBeNull();
  });

  it("returns null when the browser blocks it", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    expect(openGoogleSheetsTab()).toBeNull();
  });
});

describe("exportToGoogleSheets", () => {
  it("creates the sheet straight away when already connected, and shows it in the given tab", async () => {
    const http = fakeHttp([true]);
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab) })).resolves.toEqual({ ...SHEET, shownInTab: true });
    expect(open).not.toHaveBeenCalled();
    expect(http.post).toHaveBeenCalledWith("/orcaagents/googlesheets/export", PAYLOAD);
    expect(tab.location.href).toBe(SHEET.spreadsheetUrl);
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("runs Google's consent in the given tab, then shows the sheet there", async () => {
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    const http = fakeHttp([false, false, false, true], {
      onStatus: (call) => {
        if (call === 1) expect(tab.location.href).toBe(AUTH_URL);
      },
    });
    await expect(exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab), pollMs: 1 })).resolves.toEqual({ ...SHEET, shownInTab: true });
    expect(open).not.toHaveBeenCalled();
    expect(tab.location.href).toBe(SHEET.spreadsheetUrl);
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("returns the link without opening anything when the tab is gone", async () => {
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    tab.closed = true;
    await expect(exportToGoogleSheets(fakeHttp([true]), PAYLOAD, { tab: asWindow(tab) })).resolves.toEqual({
      ...SHEET,
      shownInTab: false,
    });
    expect(open).not.toHaveBeenCalled();
  });

  it("says the sheet wasn't shown when no tab was given", async () => {
    await expect(exportToGoogleSheets(fakeHttp([true]), PAYLOAD)).resolves.toEqual({ ...SHEET, shownInTab: false });
  });

  it("reports an empty answer from the server as an invalid address", async () => {
    const http = fakeHttp([true]);
    http.post.mockResolvedValueOnce(undefined as unknown as typeof SHEET);
    await expect(exportToGoogleSheets(http, PAYLOAD)).rejects.toThrow("invalid spreadsheet address");
  });

  it("moves the tab off the self-closing \"connected\" page before the sheet is ready", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false, true]);
    http.post.mockImplementationOnce(async () => {
      expect(tab.location.replace).toHaveBeenCalledWith("about:blank");
      expect(tab.location.href).toBe("about:blank");
      return SHEET;
    });
    await exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab), pollMs: 1 });
    expect(tab.location.href).toBe(SHEET.spreadsheetUrl);
  });

  it("opens its own tab for consent when none is given, and closes it once connected", async () => {
    const { tab, open } = openTab();
    const http = fakeHttp([false, false, true]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { pollMs: 1 })).resolves.toEqual({ ...SHEET, shownInTab: false });
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tab.close).toHaveBeenCalled();
  });

  it("sends only title, headers and rows", async () => {
    const http = fakeHttp([true]);
    await exportToGoogleSheets(http, { ...PAYLOAD, extra: "x" } as typeof PAYLOAD);
    expect(http.post.mock.calls[0][1]).toEqual(PAYLOAD);
  });

  it("fails without opening a tab when the first status check fails, and closes the given tab", async () => {
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    const http = fakeHttp([new Error("HTTP 401")]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab) })).rejects.toThrow("HTTP 401");
    expect(open).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
    expect(tab.close).toHaveBeenCalled();
  });

  it("passes on a failed export request and closes the given tab", async () => {
    const http = fakeHttp([true]);
    http.post.mockRejectedValueOnce(new Error("HTTP 502"));
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab) })).rejects.toThrow("HTTP 502");
    expect(tab.close).toHaveBeenCalled();
  });

  it("refuses a spreadsheet address that isn't Google's", async () => {
    const http = fakeHttp([true]);
    http.post.mockResolvedValueOnce({ spreadsheetId: "s", spreadsheetUrl: "javascript:alert(1)" });
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab) })).rejects.toThrow(
      "unexpected spreadsheet address",
    );
    expect(tab.location.href).toBe("about:blank");
    expect(tab.close).toHaveBeenCalled();
  });

  it("stops and closes the tab when aborted during the status check", async () => {
    const tab = fakeTab();
    const controller = new AbortController();
    const pending = exportToGoogleSheets(fakeHttp(["hang"]), PAYLOAD, { tab: asWindow(tab), signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(tab.close).toHaveBeenCalled();
  });

  it("stops and closes the tab when aborted while the sheet is being created", async () => {
    const tab = fakeTab();
    const http = fakeHttp([true]);
    http.post.mockImplementationOnce(never);
    const controller = new AbortController();
    const pending = exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab), signal: controller.signal });
    await vi.waitFor(() => expect(http.post).toHaveBeenCalled());
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(tab.close).toHaveBeenCalled();
  });

  it("gives up on a sheet request that never answers, warning that the sheet may still appear", async () => {
    const tab = fakeTab();
    const http = fakeHttp([true]);
    http.post.mockImplementationOnce(never);
    const err = (await exportToGoogleSheets(http, PAYLOAD, { tab: asWindow(tab), requestTimeoutMs: 10 }).catch(
      (e: unknown) => e,
    )) as Error;
    expect(err.message).toBe(
      "Google Sheets is taking too long. The spreadsheet may still appear in your Google Drive — check there before trying again.",
    );
    expect(err.cause).toEqual({ step: "export", timeoutMs: 10 });
    expect(tab.close).toHaveBeenCalled();
  });

  it("names the status check when it never answers", async () => {
    const err = (await exportToGoogleSheets(fakeHttp(["hang"]), PAYLOAD, { requestTimeoutMs: 10 }).catch(
      (e: unknown) => e,
    )) as Error;
    expect(err.message).toBe("Google Sheets didn't respond in time — please try again.");
    expect(err.cause).toEqual({ step: "status", timeoutMs: 10 });
  });

  it.each([
    ["an untitled export", { title: "  ", headers: ["a"], rows: [["1"]] }, "needs a title"],
    ["an empty export", { title: "T", headers: [], rows: [] }, "There's nothing to export."],
    [
      "a row wider than the limit",
      { title: "T", headers: ["a"], rows: [Array.from({ length: GOOGLE_SHEETS_LIMITS.maxColumns + 1 }, () => "x")] },
      "Too many columns",
    ],
    [
      "a cell over the limit in UTF-8 bytes",
      { title: "T", headers: ["a"], rows: [["é".repeat(20_000)]] },
      "A cell is too long",
    ],
  ])("refuses %s before uploading", async (_what, payload, message) => {
    const http = fakeHttp([true]);
    await expect(exportToGoogleSheets(http, payload)).rejects.toThrow(message);
    expect(http.post).not.toHaveBeenCalled();
  });

  it("accepts a cell right at the byte limit", async () => {
    const http = fakeHttp([true]);
    const cell = "x".repeat(GOOGLE_SHEETS_LIMITS.maxCellLength);
    await expect(exportToGoogleSheets(http, { title: "T", headers: ["a"], rows: [[cell]] })).resolves.toMatchObject(
      SHEET,
    );
  });

  it("counts control characters at their escaped JSON size", async () => {
    // 2M control characters: 6 MB at 3 bytes each, but 12 MB once escaped.
    const http = fakeHttp([true]);
    const rows = Array.from({ length: 100 }, () => ["\u0001".repeat(20_000)]);
    await expect(exportToGoogleSheets(http, { title: "T", headers: ["a"], rows })).rejects.toThrow("Too much data");
    expect(http.post).not.toHaveBeenCalled();
  });

  describe("size limits", () => {
    const L = GOOGLE_SHEETS_LIMITS;
    it.each([
      ["rows", { title: "T", headers: ["a"], rows: Array.from({ length: L.maxRows + 1 }, () => ["1"]) }, "Too many rows"],
      ["columns", { title: "T", headers: Array.from({ length: L.maxColumns + 1 }, () => "h"), rows: [] }, "Too many columns"],
      ["cell length", { title: "T", headers: ["a"], rows: [["x".repeat(L.maxCellLength + 1)]] }, "A cell is too long"],
      [
        "body size",
        { title: "T", headers: ["a"], rows: Array.from({ length: 400 }, () => ["x".repeat(30_000)]) },
        "Too much data",
      ],
    ])("checks %s before uploading", async (_what, payload, message) => {
      const http = fakeHttp([true]);
      await expect(exportToGoogleSheets(http, payload)).rejects.toThrow(message);
      expect(http.get).not.toHaveBeenCalled();
      expect(http.post).not.toHaveBeenCalled();
    });
  });
});

describe("connectGoogleSheets", () => {
  it("rejects when the user closes the tab without granting access", async () => {
    const { tab } = openTab();
    const pending = connectGoogleSheets(fakeHttp([false]), { pollMs: 1, closedGraceMs: 5 });
    await vi.waitFor(() => expect(window.open).toHaveBeenCalled());
    tab.closed = true;
    await expect(pending).rejects.toThrow("cancelled");
  });

  it("resolves when the tab closes just before the grant lands", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false, true], {
      onStatus: (call) => {
        if (call === 0) tab.closed = true;
      },
    });
    await expect(connectGoogleSheets(http, { tab: asWindow(tab), pollMs: 1 })).resolves.toBeUndefined();
    // Nothing to move off the "connected" page once the tab is closed.
    expect(tab.location.replace).not.toHaveBeenCalled();
  });

  it("closes the given tab when aborted during the sign-in request", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false]);
    http.get.mockImplementationOnce(never);
    const controller = new AbortController();
    const pending = connectGoogleSheets(http, { tab: asWindow(tab), signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(tab.close).toHaveBeenCalled();
  });

  it("closes the given tab when aborted while waiting on another flow", async () => {
    openTab();
    const first = connectGoogleSheets(fakeHttp([false]), { pollMs: 1, timeoutMs: 50 }).catch(() => undefined);
    const tab = fakeTab();
    const controller = new AbortController();
    const joined = connectGoogleSheets(fakeHttp([false]), { tab: asWindow(tab), signal: controller.signal });
    controller.abort();
    await expect(joined).rejects.toMatchObject({ name: "AbortError" });
    expect(tab.close).toHaveBeenCalled();
    await first;
  });

  it("keeps polling for the grace period after the tab closes", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false, false, false, false, true], {
      onStatus: (call) => {
        if (call === 0) tab.closed = true;
      },
    });
    await expect(
      connectGoogleSheets(http, { tab: asWindow(tab), pollMs: 1, closedGraceMs: 1000 }),
    ).resolves.toBeUndefined();
    expect(http.get).toHaveBeenCalledTimes(6); // authorize + 5 status polls
  });

  it("counts a given tab closed before consent starts as cancelled", async () => {
    const tab = fakeTab();
    tab.closed = true;
    await expect(connectGoogleSheets(fakeHttp([false]), { tab: asWindow(tab) })).rejects.toThrow("cancelled");
  });

  it("explains a blocked tab", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    await expect(connectGoogleSheets(fakeHttp([false]))).rejects.toThrow("Popup blocked");
  });

  it("passes on a failed authorize request", async () => {
    const open = vi.spyOn(window, "open");
    const http = fakeHttp([false]);
    http.get.mockRejectedValueOnce(new Error("HTTP 500"));
    await expect(connectGoogleSheets(http)).rejects.toThrow("HTTP 500");
    expect(open).not.toHaveBeenCalled();
  });

  it("refuses a sign-in address that isn't Google's, without opening it", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false], { authUrl: "javascript:alert(1)" });
    await expect(connectGoogleSheets(http, { tab: asWindow(tab) })).rejects.toThrow("unexpected sign-in address");
    expect(tab.location.href).toBe("about:blank");
    expect(tab.close).toHaveBeenCalled();
    const lookAlike = fakeHttp([false], { authUrl: "https://accounts.google.com.evil.example/x" });
    await expect(connectGoogleSheets(lookAlike, { tab: asWindow(tab) })).rejects.toThrow("unexpected sign-in address");
  });

  it.each([
    ["isn't a URL", "not a url", "invalid sign-in address"],
    ["isn't https", "http://accounts.google.com/o/oauth2/auth", "unexpected sign-in address"],
    ["has a port", "https://accounts.google.com:8443/o/oauth2/auth", "unexpected sign-in address"],
    ["has a user name", "https://user:pw@accounts.google.com/o/oauth2/auth", "unexpected sign-in address"],
  ])("refuses a sign-in address that %s", async (_what, authUrl, message) => {
    const tab = fakeTab();
    await expect(connectGoogleSheets(fakeHttp([false], { authUrl }), { tab: asWindow(tab) })).rejects.toThrow(message);
    expect(tab.location.href).toBe("about:blank");
  });

  it("gives up on a sign-in request that never answers", async () => {
    const open = vi.spyOn(window, "open");
    const http = fakeHttp([false]);
    http.get.mockImplementationOnce(never);
    const err = (await connectGoogleSheets(http, { requestTimeoutMs: 10 }).catch((e: unknown) => e)) as Error;
    expect(err.message).toBe("Google Sheets didn't respond in time — please try again.");
    expect(err.cause).toEqual({ step: "authorize", timeoutMs: 10 });
    expect(open).not.toHaveBeenCalled();
  });

  it("rides out a transient status error, and logs it", async () => {
    const { tab } = openTab();
    const blip = new Error("network");
    const http = fakeHttp([blip, true]);
    await expect(connectGoogleSheets(http, { pollMs: 1 })).resolves.toBeUndefined();
    expect(tab.close).toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("Google Sheets status check failed", { attempt: 1, error: blip });
  });

  it("counts an AbortError it didn't cause (e.g. the host's own timeout) as a failed check", async () => {
    openTab();
    const http = fakeHttp([new DOMException("timed out", "AbortError"), true]);
    await expect(connectGoogleSheets(http, { pollMs: 1 })).resolves.toBeUndefined();
  });

  it("gives up after repeated status errors, keeping the last one as the cause", async () => {
    const { tab } = openTab();
    const cause = new Error("HTTP 401");
    const err = await connectGoogleSheets(fakeHttp([cause]), { pollMs: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Couldn't check the Google Sheets connection: HTTP 401");
    expect((err as Error).cause).toBe(cause);
    expect(tab.close).toHaveBeenCalled();
  });

  it("doesn't blame a timeout on a poll error that has since recovered", async () => {
    vi.useFakeTimers();
    openTab();
    const http = fakeHttp([new Error("blip"), false]);
    const pending = connectGoogleSheets(http, { pollMs: 10, timeoutMs: 100 }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(200);
    const err = (await pending) as Error;
    expect(err.message).toBe("Google Sheets connection timed out.");
    expect(err.cause).toBeUndefined();
    expect(http.get.mock.calls.filter(([p]) => p.endsWith("/status")).length).toBeGreaterThan(2);
  });

  it("gives up after the timeout and closes the tab", async () => {
    const { tab } = openTab();
    await expect(connectGoogleSheets(fakeHttp([false]), { pollMs: 1, timeoutMs: 5 })).rejects.toThrow("timed out");
    expect(tab.close).toHaveBeenCalled();
  });

  it("times out even when a status request hangs", async () => {
    const { tab } = openTab();
    await expect(connectGoogleSheets(fakeHttp(["hang"]), { pollMs: 1, timeoutMs: 30 })).rejects.toThrow("timed out");
    expect(tab.close).toHaveBeenCalled();
  });

  it("stops and closes the tab when aborted", async () => {
    const { tab } = openTab();
    const controller = new AbortController();
    const pending = connectGoogleSheets(fakeHttp([false]), { pollMs: 1, signal: controller.signal });
    await vi.waitFor(() => expect(tab.location.href).toBe(AUTH_URL));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(tab.close).toHaveBeenCalled();
  });

  it("shares one consent flow between concurrent calls", async () => {
    const { open } = openTab();
    const http = fakeHttp([false, false, true]);
    await expect(
      Promise.all([connectGoogleSheets(http, { pollMs: 1 }), connectGoogleSheets(http, { pollMs: 1 })]),
    ).resolves.toEqual([undefined, undefined]);
    expect(open).toHaveBeenCalledTimes(1);
    expect(http.get.mock.calls.filter(([p]) => p.endsWith("/authorize"))).toHaveLength(1);
  });

  it("lets a joining call give up on its own abort while the first carries on", async () => {
    openTab();
    const http = fakeHttp([false, false, true]);
    const second = new AbortController();
    const a = connectGoogleSheets(http, { pollMs: 1 });
    const b = connectGoogleSheets(http, { pollMs: 1, signal: second.signal });
    second.abort();
    await expect(b).rejects.toMatchObject({ name: "AbortError" });
    await expect(a).resolves.toBeUndefined();
  });

  it("rejects a call made with an already-aborted signal while another flow runs", async () => {
    openTab();
    const first = new AbortController();
    const a = connectGoogleSheets(fakeHttp([false]), { pollMs: 1, signal: first.signal });
    const b = connectGoogleSheets(fakeHttp([false]), { signal: AbortSignal.abort() });
    await expect(b).rejects.toMatchObject({ name: "AbortError" });
    // The flow it skipped then fails; its rejection must not go unhandled.
    first.abort();
    await expect(a).rejects.toMatchObject({ name: "AbortError" });
  });

  it("runs its own flow when the one it joined was aborted by its caller", async () => {
    openTab();
    const http = fakeHttp([false, false, true]);
    const first = new AbortController();
    const a = connectGoogleSheets(http, { pollMs: 1, signal: first.signal });
    const b = connectGoogleSheets(http, { pollMs: 1 });
    first.abort();
    await expect(a).rejects.toMatchObject({ name: "AbortError" });
    await expect(b).resolves.toBeUndefined();
  });
});

describe("isGoogleSheetsUrl", () => {
  it.each([
    ["https://docs.google.com/spreadsheets/d/s1", true],
    ["https://evil.example/spreadsheets/d/s1", false],
    ["https://docs.google.com.evil.example/x", false],
    ["http://docs.google.com/x", false],
    ["https://docs.google.com:8443/x", false],
    ["https://u:p@docs.google.com/x", false],
    ["javascript:alert(1)", false],
    [undefined, false],
  ])("%s → %s", (url, expected) => {
    expect(isGoogleSheetsUrl(url)).toBe(expected);
  });
});

describe("disconnectGoogleSheets", () => {
  it("asks the server to drop the stored credential", async () => {
    const http = fakeHttp([true]);
    await disconnectGoogleSheets(http);
    expect(http.delete).toHaveBeenCalledWith("/orcaagents/googlesheets/oauth2/disconnect");
  });
});
