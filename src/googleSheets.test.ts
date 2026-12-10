// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { connectGoogleSheets, disconnectGoogleSheets, exportToGoogleSheets } from "./googleSheets";
import type { HttpClient } from "./UsersAccess";

afterEach(() => vi.restoreAllMocks());

const PAYLOAD = { title: "T", headers: ["a"], rows: [["1"]] };
const SHEET = { spreadsheetId: "s1", spreadsheetUrl: "https://docs.google.com/spreadsheets/d/s1" };
const AUTH_URL = "https://accounts.google.com/o/oauth2/auth?x=1";

/**
 * Status answers come from `statuses` in order; the last one repeats. An Error
 * entry makes that status call reject. `onStatus` runs before each answer.
 */
function fakeHttp(statuses: (boolean | Error)[], onStatus?: (call: number) => void) {
  let i = 0;
  const http = {
    get: vi.fn(async (path: string) => {
      if (path.endsWith("/oauth2/status")) {
        const call = i++;
        onStatus?.(call);
        const answer = statuses[Math.min(call, statuses.length - 1)];
        if (answer instanceof Error) throw answer;
        return { connected: answer };
      }
      if (path.endsWith("/oauth2/authorize")) return { authorizationUrl: AUTH_URL };
      throw new Error(`unexpected GET ${path}`);
    }),
    post: vi.fn(async () => SHEET),
    put: vi.fn(),
    delete: vi.fn(async () => undefined),
  };
  return http as typeof http & HttpClient;
}

function fakePopup() {
  const win = { closed: false, close: vi.fn(() => void (win.closed = true)) };
  return win;
}

function openPopup() {
  const popup = fakePopup();
  const open = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
  return { popup, open };
}

describe("exportToGoogleSheets", () => {
  it("creates the sheet straight away when already connected", async () => {
    const http = fakeHttp([true]);
    const open = vi.spyOn(window, "open");
    await expect(exportToGoogleSheets(http, PAYLOAD)).resolves.toEqual(SHEET);
    expect(open).not.toHaveBeenCalled();
    expect(http.post).toHaveBeenCalledWith("/orcaagents/googlesheets/export", PAYLOAD);
  });

  it("opens Google's consent popup, waits for the grant, then creates the sheet", async () => {
    const { popup, open } = openPopup();
    const http = fakeHttp([false, false, true]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { pollMs: 1 })).resolves.toEqual(SHEET);
    expect(open).toHaveBeenCalledWith(AUTH_URL, "google-sheets-oauth", expect.stringContaining("width=520"));
    expect(popup.close).toHaveBeenCalled();
  });

  it("fails without opening a popup when the first status check fails", async () => {
    const open = vi.spyOn(window, "open");
    const http = fakeHttp([new Error("HTTP 401")]);
    await expect(exportToGoogleSheets(http, PAYLOAD)).rejects.toThrow("HTTP 401");
    expect(open).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it("passes on a failed export request", async () => {
    const http = fakeHttp([true]);
    http.post.mockRejectedValueOnce(new Error("HTTP 502"));
    await expect(exportToGoogleSheets(http, PAYLOAD)).rejects.toThrow("HTTP 502");
  });
});

describe("connectGoogleSheets", () => {
  it("rejects when the user closes the popup without granting access", async () => {
    const { popup } = openPopup();
    const pending = connectGoogleSheets(fakeHttp([false]), { pollMs: 1, closedGraceMs: 5 });
    await vi.waitFor(() => expect(window.open).toHaveBeenCalled());
    popup.closed = true;
    await expect(pending).rejects.toThrow("cancelled");
  });

  it("resolves when the popup closes just before the grant lands", async () => {
    const { popup } = openPopup();
    const http = fakeHttp([false, true], (call) => {
      if (call === 0) popup.closed = true;
    });
    await expect(connectGoogleSheets(http, { pollMs: 1 })).resolves.toBeUndefined();
  });

  it("keeps polling for the grace period after the popup closes", async () => {
    const { popup } = openPopup();
    popup.closed = true;
    const http = fakeHttp([false, false, false, false, true]);
    await expect(connectGoogleSheets(http, { pollMs: 1, closedGraceMs: 1000 })).resolves.toBeUndefined();
    expect(http.get).toHaveBeenCalledTimes(6); // authorize + 5 status polls
  });

  it("explains a blocked popup", async () => {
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

  it("rides out a transient status error", async () => {
    const { popup } = openPopup();
    const http = fakeHttp([new Error("network"), true]);
    await expect(connectGoogleSheets(http, { pollMs: 1 })).resolves.toBeUndefined();
    expect(popup.close).toHaveBeenCalled();
  });

  it("gives up after repeated status errors, keeping the last one as the cause", async () => {
    const { popup } = openPopup();
    const cause = new Error("HTTP 401");
    const err = await connectGoogleSheets(fakeHttp([cause]), { pollMs: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Couldn't check the Google Sheets connection: HTTP 401");
    expect((err as Error).cause).toBe(cause);
    expect(popup.close).toHaveBeenCalled();
  });

  it("doesn't blame a timeout on a poll error that has since recovered", async () => {
    openPopup();
    const http = fakeHttp([new Error("blip"), false]);
    const err = await connectGoogleSheets(http, { pollMs: 1, timeoutMs: 20 }).catch((e: unknown) => e);
    expect((err as Error).message).toBe("Google Sheets connection timed out.");
    expect((err as Error).cause).toBeUndefined();
  });

  it("gives up after the timeout and closes the popup", async () => {
    const { popup } = openPopup();
    await expect(connectGoogleSheets(fakeHttp([false]), { pollMs: 1, timeoutMs: 5 })).rejects.toThrow("timed out");
    expect(popup.close).toHaveBeenCalled();
  });
});

describe("disconnectGoogleSheets", () => {
  it("asks the server to drop the stored credential", async () => {
    const http = fakeHttp([true]);
    await disconnectGoogleSheets(http);
    expect(http.delete).toHaveBeenCalledWith("/orcaagents/googlesheets/oauth2/disconnect");
  });
});
