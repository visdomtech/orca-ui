// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { ExportMenu, type ExportPayload } from "./ExportMenu";
import { sanitizeFilename, toCsv } from "./exportFormats";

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
    if (pdf.fail) throw new Error("chunk load failed");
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

const HEADERS = ["Manager", "Total"];
const ROWS = [["Ann", "3"]];

let downloads: { name: string; blob: Blob }[];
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
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openMenu = () => fireEvent.click(screen.getByRole("button", { name: /export/i }));
const pick = (name: string) => fireEvent.click(screen.getByRole("menuitem", { name }));

describe("toCsv", () => {
  it("quotes only cells that need it and uses CRLF", () => {
    expect(toCsv(["a", "b"], [["plain", 'say "hi", ok'], ["x", "two\nlines"]])).toBe(
      'a,b\r\nplain,"say ""hi"", ok"\r\nx,"two\nlines"',
    );
  });

  it("defuses cells that would run as formulas", () => {
    expect(toCsv(["f"], [["=SUM(A1)"], ["@cmd"], ["+A1"], ["-SUM(A1)"], ["\tx"]])).toBe(
      "f\r\n'=SUM(A1)\r\n'@cmd\r\n'+A1\r\n'-SUM(A1)\r\n'\tx",
    );
  });

  it("defuses a leading CR and then quotes the cell", () => {
    expect(toCsv(["f"], [["\r=1"]])).toBe("f\r\n\"'\r=1\"");
  });

  it("defuses formula headers too", () => {
    expect(toCsv(['=HYPERLINK("x")'], [])).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
  });

  it("leaves plain numbers alone, signed or not", () => {
    expect(toCsv(["n"], [["-2"], ["+1.5"], ["-3e5"], ["-.5"], ["42"]])).toBe("n\r\n-2\r\n+1.5\r\n-3e5\r\n-.5\r\n42");
  });

  it("still defuses signed text that only starts like a number", () => {
    expect(toCsv(["n"], [["+1 555 0100"], ["-2+3"]])).toBe("n\r\n'+1 555 0100\r\n'-2+3");
  });

  it("quotes cells holding ';', which Excel splits on in some locales", () => {
    expect(toCsv(["a"], [["x;=1+1"]])).toBe('a\r\n"x;=1+1"');
  });
});

describe("sanitizeFilename", () => {
  it("replaces characters files can't hold and spaces", () => {
    expect(sanitizeFilename('Q1/Q2: "Review completion"')).toBe("Q1-Q2-_-Review_completion-");
  });
});

describe("ExportMenu", () => {
  it("shows CSV, JSON and PDF, and hides Google Sheets without a handler", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    expect(screen.getAllByRole("menuitem").map((b) => b.textContent)).toEqual(["CSV", "JSON", "PDF"]);
  });

  it("adds Google Sheets when a handler is wired, and honours `formats`", () => {
    const { rerender } = render(
      <ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={async () => undefined} />,
    );
    openMenu();
    expect(screen.getByRole("menuitem", { name: "Google Sheets" })).toBeTruthy();
    rerender(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        formats={["pdf", "gsheet"]}
        onExportGoogleSheets={async () => undefined}
      />,
    );
    expect(screen.getAllByRole("menuitem").map((b) => b.textContent)).toEqual(["PDF", "Google Sheets"]);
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

  it("passes the resolved payload to the Google Sheets handler", async () => {
    const onExportGoogleSheets = vi.fn<(p: ExportPayload) => Promise<void>>(async () => undefined);
    render(<ExportMenu title="T" headers={HEADERS} rows={() => ROWS} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    await waitFor(() => expect(onExportGoogleSheets).toHaveBeenCalledWith({ title: "T", headers: HEADERS, rows: ROWS }));
  });

  it("closes on Escape and on an outside click", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    openMenu();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("doesn't open when disabled", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} disabled />);
    openMenu();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("stays open on a mousedown inside the menu", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    fireEvent.mouseDown(screen.getByRole("menuitem", { name: "CSV" }));
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("drops Google Sheets from explicit formats when no handler is wired", () => {
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} formats={["gsheet", "csv"]} />);
    openMenu();
    expect(screen.getAllByRole("menuitem").map((b) => b.textContent)).toEqual(["CSV"]);
  });

  it("disables the trigger and shows the busy label until the export settles", async () => {
    let finish!: () => void;
    const onExportGoogleSheets = vi.fn(() => new Promise<void>((r) => (finish = r)));
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={onExportGoogleSheets} />);
    openMenu();
    pick("Google Sheets");
    const trigger = await screen.findByRole("button", { name: /exporting to sheets/i });
    expect((trigger as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
    await waitFor(() => expect(onExportGoogleSheets).toHaveBeenCalledTimes(1));
    finish();
    const idle = await screen.findByRole("button", { name: /^export$/i });
    expect((idle as HTMLButtonElement).disabled).toBe(false);
    expect(onExportGoogleSheets).toHaveBeenCalledTimes(1);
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

  it("shows an error and re-enables the trigger when jsPDF fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    pdf.fail = true;
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} />);
    openMenu();
    pick("PDF");
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "chunk load failed");
    expect((screen.getByRole("button", { name: /^export$/i }) as HTMLButtonElement).disabled).toBe(false);
    expect(pdf.save).not.toHaveBeenCalled();
  });
});

describe("ExportMenu errors", () => {
  const failing = (error: unknown) => async () => {
    throw error;
  };

  it("shows the error as an alert, logs it, and clears it when the menu reopens", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("Popup blocked");
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={failing(error)} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toBe("Popup blocked");
    expect(log).toHaveBeenCalledWith("ExportMenu export failed", { format: "gsheet", error });
    openMenu();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falls back to a generic message for non-Error throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ExportMenu title="T" headers={HEADERS} rows={ROWS} onExportGoogleSheets={failing("boom")} />);
    openMenu();
    pick("Google Sheets");
    expect((await screen.findByRole("alert")).textContent).toBe("Export failed");
  });

  it("hands the error to onError instead of showing it inline", async () => {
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

  it("reports a failing lazy rows() loader", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ExportMenu title="T" headers={HEADERS} rows={() => Promise.reject(new Error("load failed"))} />);
    openMenu();
    pick("CSV");
    expect((await screen.findByRole("alert")).textContent).toBe("load failed");
    expect(downloads).toHaveLength(0);
  });
});
