// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  connectGoogleSheets,
  disconnectGoogleSheets,
  exportToGoogleSheets,
  GOOGLE_SHEETS_LIMITS,
  openGoogleSheetsWindow,
} from "./googleSheets";
import type { HttpClient } from "./httpClient";

afterEach(() => vi.restoreAllMocks());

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
    location: { href: "about:blank" },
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

describe("openGoogleSheetsWindow", () => {
  it("opens a blank tab that can't reach back into the page", () => {
    const { tab, open } = openTab();
    expect(openGoogleSheetsWindow()).toBe(tab);
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tab.opener).toBeNull();
  });

  it("returns null when the browser blocks it", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    expect(openGoogleSheetsWindow()).toBeNull();
  });
});

describe("exportToGoogleSheets", () => {
  it("creates the sheet straight away when already connected, and shows it in the target tab", async () => {
    const http = fakeHttp([true]);
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { target: asWindow(tab) })).resolves.toEqual(SHEET);
    expect(open).not.toHaveBeenCalled();
    expect(http.post).toHaveBeenCalledWith("/orcaagents/googlesheets/export", PAYLOAD);
    expect(tab.location.href).toBe(SHEET.spreadsheetUrl);
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("runs Google's consent in the target tab, then shows the sheet there", async () => {
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    const http = fakeHttp([false, false, false, true], {
      onStatus: (call) => {
        if (call === 1) expect(tab.location.href).toBe(AUTH_URL);
      },
    });
    await expect(exportToGoogleSheets(http, PAYLOAD, { target: asWindow(tab), pollMs: 1 })).resolves.toEqual(SHEET);
    expect(open).not.toHaveBeenCalled();
    expect(tab.location.href).toBe(SHEET.spreadsheetUrl);
    expect(tab.close).not.toHaveBeenCalled();
  });

  it("opens its own tab for consent when none is given, and closes it once connected", async () => {
    const { tab, open } = openTab();
    const http = fakeHttp([false, false, true]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { pollMs: 1 })).resolves.toEqual(SHEET);
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tab.close).toHaveBeenCalled();
  });

  it("sends only title, headers and rows", async () => {
    const http = fakeHttp([true]);
    await exportToGoogleSheets(http, { ...PAYLOAD, extra: "x" } as typeof PAYLOAD);
    expect(http.post.mock.calls[0][1]).toEqual(PAYLOAD);
  });

  it("fails without opening a tab when the first status check fails, and closes the target", async () => {
    const open = vi.spyOn(window, "open");
    const tab = fakeTab();
    const http = fakeHttp([new Error("HTTP 401")]);
    await expect(exportToGoogleSheets(http, PAYLOAD, { target: asWindow(tab) })).rejects.toThrow("HTTP 401");
    expect(open).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
    expect(tab.close).toHaveBeenCalled();
  });

  it("passes on a failed export request and closes the target", async () => {
    const http = fakeHttp([true]);
    http.post.mockRejectedValueOnce(new Error("HTTP 502"));
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { target: asWindow(tab) })).rejects.toThrow("HTTP 502");
    expect(tab.close).toHaveBeenCalled();
  });

  it("refuses a spreadsheet address that isn't Google's", async () => {
    const http = fakeHttp([true]);
    http.post.mockResolvedValueOnce({ spreadsheetId: "s", spreadsheetUrl: "javascript:alert(1)" });
    const tab = fakeTab();
    await expect(exportToGoogleSheets(http, PAYLOAD, { target: asWindow(tab) })).rejects.toThrow(
      "unexpected spreadsheet address",
    );
    expect(tab.location.href).toBe("about:blank");
    expect(tab.close).toHaveBeenCalled();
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
    await expect(connectGoogleSheets(http, { target: asWindow(tab), pollMs: 1 })).resolves.toBeUndefined();
  });

  it("keeps polling for the grace period after the tab closes", async () => {
    const tab = fakeTab();
    const http = fakeHttp([false, false, false, false, true], {
      onStatus: (call) => {
        if (call === 0) tab.closed = true;
      },
    });
    await expect(
      connectGoogleSheets(http, { target: asWindow(tab), pollMs: 1, closedGraceMs: 1000 }),
    ).resolves.toBeUndefined();
    expect(http.get).toHaveBeenCalledTimes(6); // authorize + 5 status polls
  });

  it("counts a target tab closed before consent starts as cancelled", async () => {
    const tab = fakeTab();
    tab.closed = true;
    await expect(connectGoogleSheets(fakeHttp([false]), { target: asWindow(tab) })).rejects.toThrow("cancelled");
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
    await expect(connectGoogleSheets(http, { target: asWindow(tab) })).rejects.toThrow("unexpected sign-in address");
    expect(tab.location.href).toBe("about:blank");
    const lookAlike = fakeHttp([false], { authUrl: "https://accounts.google.com.evil.example/x" });
    await expect(connectGoogleSheets(lookAlike, { target: asWindow(tab) })).rejects.toThrow("unexpected sign-in address");
  });

  it("rides out a transient status error", async () => {
    const { tab } = openTab();
    const http = fakeHttp([new Error("network"), true]);
    await expect(connectGoogleSheets(http, { pollMs: 1 })).resolves.toBeUndefined();
    expect(tab.close).toHaveBeenCalled();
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
    openTab();
    const http = fakeHttp([new Error("blip"), false]);
    const err = await connectGoogleSheets(http, { pollMs: 1, timeoutMs: 20 }).catch((e: unknown) => e);
    expect((err as Error).message).toBe("Google Sheets connection timed out.");
    expect((err as Error).cause).toBeUndefined();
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

describe("disconnectGoogleSheets", () => {
  it("asks the server to drop the stored credential", async () => {
    const http = fakeHttp([true]);
    await disconnectGoogleSheets(http);
    expect(http.delete).toHaveBeenCalledWith("/orcaagents/googlesheets/oauth2/disconnect");
  });
});
