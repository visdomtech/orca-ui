// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExportMenu, type ExportPayload } from "./ExportMenu";
import { sanitizeFilename, toCsv } from "./exportFormats";

const HEADERS = ["Manager", "Total"];
const ROWS = [["Ann", "3"]];

let downloads: { name: string; blob: Blob }[];
beforeEach(() => {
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
    expect(toCsv(["f"], [["=SUM(A1)"], ["@cmd"], ["+1"], ["-2"]])).toBe("f\r\n'=SUM(A1)\r\n'@cmd\r\n'+1\r\n'-2");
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

  it("shows the handler's error next to the button", async () => {
    render(
      <ExportMenu
        title="T"
        headers={HEADERS}
        rows={ROWS}
        onExportGoogleSheets={async () => {
          throw new Error("Popup blocked");
        }}
      />,
    );
    openMenu();
    pick("Google Sheets");
    expect(await screen.findByText("Popup blocked")).toBeTruthy();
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
});
