// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { exportPdf, PDF_MAX_ROWS, preloadPdfLib, sanitizeFilename, toCsv, toJson } from "./exportFormats";

// jsPDF stand-in. `failures` makes that many loads of jspdf-autotable fail,
// like a chunk that couldn't be fetched; `loaded` records any load of jsPDF.
const jspdf = vi.hoisted(() => ({ loaded: false, failures: 0, saved: [] as string[] }));
vi.mock("jspdf", () => {
  jspdf.loaded = true;
  return {
    jsPDF: class {
      setFontSize() {}
      text() {}
      save(name: string) {
        jspdf.saved.push(name);
      }
    },
  };
});
vi.mock("jspdf-autotable", async () => {
  if (jspdf.failures > 0) {
    jspdf.failures--;
    throw new Error("Failed to fetch dynamically imported module");
  }
  return { autoTable: () => undefined };
});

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

  it("defuses a leading CR or LF and then quotes the cell", () => {
    expect(toCsv(["f"], [["\r=1"], ["\n=1"]])).toBe("f\r\n\"'\r=1\"\r\n\"'\n=1\"");
  });

  it("defuses full-width formula characters", () => {
    expect(toCsv(["f"], [["＝1+1"], ["＋1"], ["－1"], ["＠x"]])).toBe("f\r\n'＝1+1\r\n'＋1\r\n'－1\r\n'＠x");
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

  it("leaves a formula character that isn't first alone", () => {
    expect(toCsv(["n"], [["a=b"], ["1-2"]])).toBe("n\r\na=b\r\n1-2");
  });

  it("quotes cells holding ';', which Excel splits on in some locales", () => {
    expect(toCsv(["a"], [["x;=1+1"]])).toBe('a\r\n"x;=1+1"');
  });
});

describe("toJson", () => {
  const parse = (headers: string[], rows: string[][]) => JSON.parse(toJson({ title: "T", headers, rows }));

  it("keys each row by header and fills missing cells", () => {
    expect(parse(["a", "b"], [["1", "2"], ["3"]]).rows).toEqual([
      { a: "1", b: "2" },
      { a: "3", b: "" },
    ]);
  });

  it("keeps every column when headers repeat", () => {
    expect(parse(["Name", "Name", "Name_2"], [["a", "b", "c"]]).rows).toEqual([
      { Name: "a", Name_2: "b", Name_2_2: "c" },
    ]);
  });

  it("keeps cells past the last header", () => {
    expect(parse(["a"], [["1", "2"]]).rows).toEqual([{ a: "1", "Column 2": "2" }]);
  });

  it('keeps a "__proto__" column as data', () => {
    const [row] = parse(["__proto__", "a"], [["x", "1"]]).rows;
    expect(Object.keys(row)).toEqual(["__proto__", "a"]);
    expect(row.__proto__).toBe("x");
  });

  it("keeps the raw title and headers", () => {
    expect(parse(["a", "a"], [])).toEqual({ title: "T", headers: ["a", "a"], rows: [] });
  });

  it("pretty-prints small exports and writes large ones compactly", () => {
    expect(toJson({ title: "T", headers: ["a"], rows: [["1"]] })).toContain("\n  ");
    const big = Array.from({ length: 1001 }, () => ["1"]);
    expect(toJson({ title: "T", headers: ["a"], rows: big })).not.toContain("\n");
  });
});

describe("sanitizeFilename", () => {
  it("replaces characters files can't hold and spaces", () => {
    expect(sanitizeFilename('Q1/Q2: "Review completion"')).toBe("Q1-Q2-_-Review_completion-");
  });

  it.each([
    ["", "export"],
    ["   ", "export"],
    ["///", "export"],
    ["...", "export"],
    ["a\u0001b.", "ab"],
    [".hidden", "hidden"],
    ["Отчёт 2024", "Отчёт_2024"],
  ])("turns %j into %j", (title, expected) => {
    expect(sanitizeFilename(title)).toBe(expected);
  });
});

describe("exportPdf", () => {
  it("refuses more rows than a PDF can take, before loading jsPDF", async () => {
    const rows = Array.from({ length: PDF_MAX_ROWS + 1 }, () => ["x"]);
    await expect(exportPdf({ title: "T", headers: ["a"], rows })).rejects.toThrow(
      "Too many rows for a PDF (5,001, max 5,000). Export as CSV instead.",
    );
    expect(jspdf.loaded).toBe(false);
  });

  it("retries loading jsPDF after a failed load", async () => {
    jspdf.failures = 1;
    await expect(preloadPdfLib()).resolves.toBeUndefined();
    await exportPdf({ title: "T", headers: ["a"], rows: [["1"]] });
    expect(jspdf.saved).toEqual(["T.pdf"]);
  });
});
