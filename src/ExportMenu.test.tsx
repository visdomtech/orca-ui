// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { ExportMenu, type ExportMenuProps } from "./ExportMenu";
import { preloadPdfLib } from "./exportFormats";
import { connectGoogleSheets, exportToGoogleSheets } from "./googleSheets";
import type { HttpClient } from "./httpClient";

// jsPDF stand-in. `fail` makes the dynamic import blow up, like a chunk that
// can't be fetched.
type Spy = Mock<(...args: unknown[]) => unknown>;
const pdf = vi.hoisted(() => ({
  fail: false,
  options: undefined as unknown,
  text: undefined as unknown as Spy,
  save: undefined as unknown as Spy,
  autoTable: undefined as unknown as Spy,
}));
vi.mock("jspdf", () => ({
  get jsPDF() {
    if (pdf.fail) throw new Error("Failed to fetch dynamically imported module");
    return class {
      constructor(options: unknown) {
        pdf.options = options;
      }
      setFontSize() {}
      text = pdf.text;
      save = pdf.save;
    };
  },
}));
vi.mock("jspdf-autotable", () => ({ autoTable: (...args: unknown[]) => pdf.autoTable(...args) }));
// Wraps preloadPdfLib so a test can see the menu preload jsPDF.
vi.mock("./exportFormats", async (importOriginal) => {
  const mod = await importOriginal<typeof import("./exportFormats")>();
  return { ...mod, preloadPdfLib: vi.fn(mod.preloadPdfLib) };
});

const HEADERS = ["Manager", "Total"];
const ROWS = [["Ann", "3"]];

beforeAll(() => {
  // antd's Dropdown measures itself with ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

function fakeTab() {
  const tab = {
    closed: false,
    opener: {} as unknown,
    location: { href: "about:blank", replace: vi.fn() },
    close: vi.fn(() => void (tab.closed = true)),
  };
  return tab;
}

/**
 * Behaves like a real tab: a navigation takes effect later, so `href` still
 * reads about:blank right after it's set. `navigatedTo` records where it went.
 */
function navigatingTab() {
  const tab = {
    closed: false,
    opener: {} as unknown,
    navigatedTo: null as string | null,
    location: {
      get href() {
        return "about:blank";
      },
      set href(url: string) {
        tab.navigatedTo = url;
      },
      replace: vi.fn(),
    },
    close: vi.fn(() => void (tab.closed = true)),
  };
  return tab;
}

const SHEET = { spreadsheetId: "s1", spreadsheetUrl: "https://docs.google.com/spreadsheets/d/s1" };

/** An HttpClient for a user already connected to Google Sheets. */
function connectedHttp(): HttpClient {
  return {
    get: async <T,>() => ({ connected: true }) as T,
    post: async <T,>() => SHEET as T,
    put: async <T,>() => undefined as T,
    delete: async <T,>() => undefined as T,
  };
}

let downloads: { name: string; blob: Blob }[];
let tab: ReturnType<typeof fakeTab>;
beforeEach(() => {
  Object.assign(pdf, { fail: false, options: undefined, text: vi.fn(), save: vi.fn(), autoTable: vi.fn() });
  downloads = [];
  let last: Blob | null = null;
  URL.createObjectURL = vi.fn((b: Blob) => {
    last = b;
    return "blob:x";
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, blob: last! });
  });
  tab = fakeTab();
  vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const trigger = () => screen.getByRole("button", { name: /export/i });
const openMenu = () => fireEvent.click(trigger());
const pick = (name: string) => fireEvent.click(screen.getByRole("menuitem", { name }));
const itemLabels = () => screen.getAllByRole("menuitem").map((b) => b.textContent);
// antd keeps a closing dropdown in the DOM (jsdom never ends its leave
// animation), so ask the trigger instead.
const menuIsOpen = () => trigger().getAttribute("aria-expanded") === "true";
/** Waits until the trigger is back to an enabled "Export". */
const waitIdle = () =>
  waitFor(() => {
    const button = trigger() as HTMLButtonElement;
    expect(button.textContent).toBe("Export");
    expect(button.disabled).toBe(false);
    return button;
  });

/** Once the export has settled and the menu has closed, one click reopens it. */
async function reopenAfterPick() {
  await waitIdle();
  await waitFor(() => expect(menuIsOpen()).toBe(false));
  openMenu();
  expect(menuIsOpen()).toBe(true);
}

type SheetsHandler = NonNullable<ExportMenuProps["onExportGoogleSheets"]>;

describe("ExportMenu", () => {
  it("shows CSV, JSON and PDF, and hides Google Sheets without a handler", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    expect(itemLabels()).toEqual(["CSV", "JSON", "PDF"]);
  });

  it("adds Google Sheets when a handler is wired, and honours `formats`", () => {
    const { rerender } = render(
      <ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={async () => null} />,
    );
    openMenu();
    expect(screen.getByRole("menuitem", { name: "Google Sheets" })).toBeTruthy();
    rerender(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        formats={["pdf", "gsheet", "pdf"]}
        onExportGoogleSheets={async () => null}
      />,
    );
    expect(itemLabels()).toEqual(["PDF", "Google Sheets"]);
  });

  it("drops Google Sheets from explicit formats when no handler is wired", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} formats={["gsheet", "csv"]} />);
    openMenu();
    expect(itemLabels()).toEqual(["CSV"]);
  });

  it("disables the trigger when there's nothing to export to", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} formats={["gsheet"]} />);
    expect((trigger() as HTMLButtonElement).disabled).toBe(true);
  });

  it("resolves lazy rows only on pick, then downloads a UTF-8 CSV with a BOM", async () => {
    const rows = vi.fn(async () => ROWS);
    render(<ExportMenu title="Review completion" headers={HEADERS} rows={rows} />);
    expect(rows).not.toHaveBeenCalled();
    openMenu();
    pick("CSV");
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].name).toBe("Review_completion.csv");
    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe("Manager,Total\r\nAnn,3");
    expect(window.open).not.toHaveBeenCalled();
  });

  it("downloads JSON as objects keyed by header", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={[["Ann", "3"], ["Bo"]]} />);
    openMenu();
    pick("JSON");
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(JSON.parse(await downloads[0].blob.text())).toEqual({
      title: "T",
      headers: HEADERS,
      rows: [
        { Manager: "Ann", Total: "3" },
        { Manager: "Bo", Total: "" },
      ],
    });
  });

  it("closes when an item is picked", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    expect(menuIsOpen()).toBe(true);
    pick("CSV");
    await waitFor(() => expect(menuIsOpen()).toBe(false));
  });

  it("closes on Escape and on an outside click", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    fireEvent.keyDown(trigger(), { key: "Escape" });
    await waitFor(() => expect(menuIsOpen()).toBe(false));
    openMenu();
    expect(menuIsOpen()).toBe(true);
    fireEvent.mouseDown(document.body);
    fireEvent.click(document.body);
    await waitFor(() => expect(menuIsOpen()).toBe(false));
  });

  // Arrow-key movement between items is antd's own (tested upstream); jsdom
  // can't show it past the first item because antd checks layout.
  it("works from the keyboard: focus moves in, arrows reach the items, Escape returns it", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    trigger().focus();
    openMenu();
    // antd focuses the menu a few animation frames after it opens.
    await waitFor(() => expect(document.activeElement?.closest('[role="menu"]')).toBeTruthy());
    const items = screen.getAllByRole("menuitem");
    const press = (key: string, keyCode: number) => fireEvent.keyDown(document.activeElement!, { key, keyCode });
    press("ArrowDown", 40);
    await waitFor(() => expect(items).toContain(document.activeElement));
    press("Escape", 27);
    await waitFor(() => expect(menuIsOpen()).toBe(false));
    expect(document.activeElement).toBe(trigger());
  });

  it("puts focus back on the trigger after an item is chosen from the keyboard", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    trigger().focus();
    openMenu();
    await waitFor(() => expect(document.activeElement?.closest('[role="menu"]')).toBeTruthy());
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown", keyCode: 40 });
    await waitFor(() => expect(screen.getAllByRole("menuitem")).toContain(document.activeElement));
    fireEvent.click(document.activeElement!);
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(document.activeElement).toBe(trigger());
  });

  it("doesn't open when disabled", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} disabled />);
    openMenu();
    expect(menuIsOpen()).toBe(false);
  });

  it("closes an open menu when it becomes disabled", async () => {
    const { rerender } = render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    expect(menuIsOpen()).toBe(true);
    rerender(<ExportMenu title="T" headers={HEADERS} rows={ROWS} disabled />);
    await waitFor(() => expect(menuIsOpen()).toBe(false));
    rerender(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    expect(menuIsOpen()).toBe(false);
  });

  it("applies className and style to the root", () => {
    const { container } = render(
      <ExportMenu title="T" headers={HEADERS} rows={ROWS} className="toolbar-export" style={{ marginLeft: 8 }} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toBe("toolbar-export");
    expect(root.style.marginLeft).toBe("8px");
  });

  it("starts loading jsPDF when the menu opens, only if PDF is offered", () => {
    const load = vi.mocked(preloadPdfLib);
    load.mockClear();
    const { unmount } = render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} formats={["csv"]} />);
    openMenu();
    expect(load).not.toHaveBeenCalled();
    unmount();
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("blocks the trigger and shows the busy label until the export settles", async () => {
    let finish!: () => void;
    const onExportGoogleSheets = vi.fn<SheetsHandler>(() => new Promise<null>((r) => (finish = () => r(null))));
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    const busy = await screen.findByRole("button", { name: /exporting to sheets/i });
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(busy);
    expect(menuIsOpen()).toBe(false);
    await waitFor(() => expect(onExportGoogleSheets).toHaveBeenCalledTimes(1));
    finish();
    await waitIdle();
    expect(trigger().hasAttribute("aria-disabled")).toBe(false);
    expect(onExportGoogleSheets).toHaveBeenCalledTimes(1);
  });
});

describe("ExportMenu Google Sheets", () => {
  it("opens a tab on the click, before rows resolve, and hands it to the handler", async () => {
    let releaseRows!: (rows: string[][]) => void;
    const rows = () => new Promise<string[][]>((r) => (releaseRows = r));
    const onExportGoogleSheets = vi.fn<SheetsHandler>(async () => null);
    render(<ExportMenu title="T" headers={HEADERS} rows={rows} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    // Opened synchronously in the click, while rows are still loading.
    expect(window.open).toHaveBeenCalledWith("about:blank", "_blank");
    releaseRows(ROWS);
    await waitFor(() => expect(onExportGoogleSheets).toHaveBeenCalled());
    const [payload, context] = onExportGoogleSheets.mock.calls[0];
    expect(payload).toEqual({ title: "T", headers: HEADERS, rows: ROWS });
    expect(context.tab).toBe(tab);
    expect(context.signal).toBeInstanceOf(AbortSignal);
    await waitIdle();
  });

  it("leaves the tab showing the new sheet after exportToGoogleSheets", async () => {
    const real = navigatingTab();
    vi.mocked(window.open).mockReturnValue(real as unknown as Window);
    const http = connectedHttp();
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={(payload, context) => exportToGoogleSheets(http, payload, context)}
      />,
    );
    openMenu();
    pick("Google Sheets");
    await waitIdle();
    expect(real.navigatedTo).toBe(SHEET.spreadsheetUrl);
    expect(real.close).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("links to the sheet when the browser blocked the tab, until the menu reopens", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    const http = connectedHttp();
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={(payload, context) => exportToGoogleSheets(http, payload, context)}
      />,
    );
    openMenu();
    pick("Google Sheets");
    const link = await screen.findByRole("link", { name: "Open in Google Sheets" });
    expect(link.getAttribute("href")).toBe(SHEET.spreadsheetUrl);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByRole("status").textContent).toContain("Spreadsheet created.");
    await reopenAfterPick();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("won't take a handler that drops exportToGoogleSheets's result", () => {
    const http = connectedHttp();
    // @ts-expect-error -- the result says whether to keep the tab; dropping it would close the sheet.
    const dropsResult: SheetsHandler = async (payload, context) => {
      await exportToGoogleSheets(http, payload, context);
    };
    const keepsResult: SheetsHandler = (payload, context) => exportToGoogleSheets(http, payload, context);
    expect([dropsResult, keepsResult]).toHaveLength(2);
  });

  it("closes a tab used only for sign-in and links to the sheet the handler made", async () => {
    let checks = 0; // not connected on the first status check, connected after
    const http: HttpClient = {
      get: async <T,>(path: string) =>
        (path.endsWith("/authorize")
          ? { authorizationUrl: "https://accounts.google.com/o/oauth2/auth" }
          : { connected: checks++ > 0 }) as T,
      post: async <T,>() => undefined as T,
      put: async <T,>() => undefined as T,
      delete: async <T,>() => undefined as T,
    };
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={async (_p, context) => {
          await connectGoogleSheets(http, { ...context, pollMs: 1 });
          return { ...SHEET, shownInTab: false }; // uploaded some other way
        }}
      />,
    );
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("link", { name: "Open in Google Sheets" })).getAttribute("href")).toBe(
      SHEET.spreadsheetUrl,
    );
    expect(tab.location.href).toBe("https://accounts.google.com/o/oauth2/auth");
    expect(tab.close).toHaveBeenCalled();
  });

  it("only links to Google Sheets addresses", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={async () => ({ shownInTab: false, spreadsheetUrl: "https://evil.example/spreadsheets/d/s1" })}
      />,
    );
    openMenu();
    pick("Google Sheets");
    await waitIdle();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("links to the sheet when the user closed the tab before it was ready", async () => {
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={async (_p, context) => {
          context.tab?.close();
          return { ...SHEET, shownInTab: false };
        }}
      />,
    );
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("link", { name: "Open in Google Sheets" })).getAttribute("href")).toBe(
      SHEET.spreadsheetUrl,
    );
  });

  it("ignores a returned link that isn't https", async () => {
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={async () => ({ shownInTab: false, spreadsheetUrl: "javascript:alert(1)" })}
      />,
    );
    openMenu();
    pick("Google Sheets");
    await waitIdle();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("closes the tab if the handler never used it", async () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={async () => null} />);
    openMenu();
    pick("Google Sheets");
    await waitFor(() => expect(tab.close).toHaveBeenCalled());
  });

  it("closes the tab when the export fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onExportGoogleSheets = async () => {
      throw new Error("Too many rows for Google Sheets (60,000, max 50,000). Export as CSV instead.");
    };
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toContain("Too many rows for Google Sheets");
    expect(tab.close).toHaveBeenCalled();
  });

  it("aborts the export when the menu unmounts, without reporting an error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let seen: AbortSignal | undefined;
    const onExportGoogleSheets = vi.fn<SheetsHandler>(
      (_p, { signal }) =>
        new Promise((_resolve, reject) => {
          seen = signal;
          signal.addEventListener("abort", () => reject(new DOMException("cancelled", "AbortError")));
        }),
    );
    const onError = vi.fn();
    const { unmount } = render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={onExportGoogleSheets}
        onError={onError}
      />,
    );
    openMenu();
    pick("Google Sheets");
    await waitFor(() => expect(onExportGoogleSheets).toHaveBeenCalled());
    unmount();
    expect(seen?.aborted).toBe(true);
    await waitFor(() => expect(tab.close).toHaveBeenCalled());
    expect(onError).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("doesn't call the handler when the menu unmounts while rows load", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let releaseRows!: (rows: string[][]) => void;
    const rows = () => new Promise<string[][]>((r) => (releaseRows = r));
    const onExportGoogleSheets = vi.fn<SheetsHandler>(async () => null);
    const { unmount } = render(
      <ExportMenu title="T" headers={HEADERS} rows={rows} onExportGoogleSheets={onExportGoogleSheets} />,
    );
    openMenu();
    pick("Google Sheets");
    unmount();
    releaseRows(ROWS);
    await waitFor(() => expect(tab.close).toHaveBeenCalled());
    expect(onExportGoogleSheets).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("reports an AbortError the menu didn't cause, e.g. a host request timing out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onExportGoogleSheets = async () => {
      throw new DOMException("signal is aborted without reason", "AbortError");
    };
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't export to Google Sheets — please try again.",
    );
    expect(tab.close).toHaveBeenCalled();
  });
});

describe("ExportMenu PDF", () => {
  it("builds a landscape PDF with jsPDF + autoTable and saves it", async () => {
    render(<ExportMenu title="Review completion" headers={HEADERS} rows={ROWS} />);
    openMenu();
    pick("PDF");
    await waitFor(() => expect(pdf.save).toHaveBeenCalledWith("Review_completion.pdf"));
    expect(pdf.options).toEqual({ orientation: "landscape" });
    expect(pdf.text).toHaveBeenCalledWith("Review completion", 14, 15);
    expect(pdf.autoTable).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ head: [HEADERS], body: ROWS }),
    );
  });

  it("shows a friendly error and re-enables the trigger when jsPDF fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    pdf.fail = true;
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    pick("PDF");
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn't export to PDF — please try again.");
    await waitIdle();
    expect(pdf.save).not.toHaveBeenCalled();
  });
});

describe("ExportMenu errors", () => {
  const failing = (error: unknown) => async () => {
    throw error;
  };

  it("shows the error as an alert, logs it, and clears it when the menu reopens", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("Popup blocked — allow popups for this site to connect Google Sheets.");
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={failing(error)} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toBe(error.message);
    expect(log).toHaveBeenCalledWith("ExportMenu export failed", { format: "gsheet", error });
    await reopenAfterPick();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falls back to a generic message for non-Error throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={failing("boom")} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't export to Google Sheets — please try again.",
    );
  });

  it("hands the original error to onError instead of showing it inline", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("nope");
    const onError = vi.fn();
    render(
      <ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={failing(error)} onError={onError} />,
    );
    openMenu();
    pick("Google Sheets");
    await waitFor(() => expect(onError).toHaveBeenCalledWith(error, "gsheet"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("nope")).toBeNull();
  });

  it("survives an onError that throws", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const boom = new Error("handler bug");
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={failing(new Error("nope"))}
        onError={() => {
          throw boom;
        }}
      />,
    );
    openMenu();
    pick("Google Sheets");
    await waitFor(() => expect(log).toHaveBeenCalledWith("ExportMenu onError threw", boom));
    await waitIdle();
  });

  it("reports a failing lazy rows() loader", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ExportMenu title="T" headers={HEADERS} rows={() => Promise.reject(new Error("Report isn't ready yet."))} />);
    openMenu();
    pick("CSV");
    expect((await screen.findByRole("alert")).textContent).toBe("Report isn't ready yet.");
    expect(downloads).toHaveLength(0);
  });
});
