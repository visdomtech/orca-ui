// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { connectGoogleSheets, exportToGoogleSheets } from "./googleSheets";
import type { HttpClient } from "./UsersAccess";

afterEach(() => vi.restoreAllMocks());

const PAYLOAD = { title: "T", headers: ["a"], rows: [["1"]] };
const SHEET = { spreadsheetId: "s1", spreadsheetUrl: "https://docs.google.com/spreadsheets/d/s1" };
const AUTH_URL = "https://accounts.google.com/o/oauth2/auth?x=1";

/** Status answers come from `statuses` in order; the last one repeats. */
function fakeHttp(statuses: boolean[]) {
  let i = 0;
  const http = {
    get: vi.fn(async (path: string) => {
      if (path.endsWith("/oauth2/status")) return { connected: statuses[Math.min(i++, statuses.length - 1)] };
      if (path.endsWith("/oauth2/authorize")) return { authorizationUrl: AUTH_URL };
      throw new Error(`unexpected GET ${path}`);
    }),
    post: vi.fn(async () => SHEET),
    put: vi.fn(),
    delete: vi.fn(),
  };
  return http as typeof http & HttpClient;
}

function fakePopup() {
  const win = { closed: false, close: vi.fn(() => void (win.closed = true)) };
  return win;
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
    const popup = fakePopup();
    const open = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const http = fakeHttp([false, false, true]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { pollMs: 1 })).resolves.toEqual(SHEET);
    expect(open).toHaveBeenCalledWith(AUTH_URL, "google-sheets-oauth", expect.stringContaining("width=520"));
    expect(popup.close).toHaveBeenCalled();
  });
});

describe("connectGoogleSheets", () => {
  it("rejects when the user closes the popup without granting access", async () => {
    const popup = fakePopup();
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const pending = connectGoogleSheets(fakeHttp([false]), { pollMs: 1 });
    await vi.waitFor(() => expect(window.open).toHaveBeenCalled());
    popup.closed = true;
    await expect(pending).rejects.toThrow("cancelled");
  });

  it("explains a blocked popup", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    await expect(connectGoogleSheets(fakeHttp([false]))).rejects.toThrow("Popup blocked");
  });

  it("gives up after the timeout and closes the popup", async () => {
    const popup = fakePopup();
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    await expect(connectGoogleSheets(fakeHttp([false]), { pollMs: 1, timeoutMs: 5 })).rejects.toThrow("timed out");
    expect(popup.close).toHaveBeenCalled();
  });
});
