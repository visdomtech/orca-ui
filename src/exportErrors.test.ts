import { describe, expect, it } from "vitest";

import { exportErrorMessage } from "./exportErrors";

const GENERIC = "Couldn't export to Google Sheets — please try again.";

describe("exportErrorMessage", () => {
  it.each([
    ["a bare status line", new Error("HTTP 502: Bad Gateway"), GENERIC],
    ["a network failure", new TypeError("Failed to fetch"), GENERIC],
    ["an empty message", new Error(""), GENERIC],
    ["a non-Error throw", "boom", GENERIC],
    ["nothing at all", undefined, GENERIC],
    ["an abort", new DOMException("signal is aborted without reason", "AbortError"), GENERIC],
    ["a chunk that couldn't load", new Error("Loading chunk 42 failed."), GENERIC],
    ["a clear message", new Error("Google Sheets connection cancelled."), "Google Sheets connection cancelled."],
    ["Safari's network failure", new TypeError("Load failed"), GENERIC],
    ["WebKit's abort", new DOMException("Fetch is aborted", "AbortError"), GENERIC],
    ["a timeout", new DOMException("The operation timed out.", "TimeoutError"), GENERIC],
    ["an aborted operation", new DOMException("The operation was aborted.", "AbortError"), GENERIC],
    [
      "a server reason mentioning an upload",
      new Error("Upload failed: Drive storage quota exceeded"),
      "Upload failed: Drive storage quota exceeded",
    ],
    [
      "a server reason mentioning an abort",
      new Error("Export aborted: the spreadsheet is locked"),
      "Export aborted: the spreadsheet is locked",
    ],
    [
      "a message that merely mentions chunks",
      new Error("Export the report in smaller chunks."),
      "Export the report in smaller chunks.",
    ],
  ])("maps %s", (_what, error, expected) => {
    expect(exportErrorMessage(error, "gsheet")).toBe(expected);
  });

  it.each([
    ["body.detail", { body: { detail: "too many authorize requests" } }],
    ["response.detail", { response: { detail: "too many authorize requests" } }],
    ["data.detail", { data: { detail: "too many authorize requests" } }],
    ["body.error", { body: { error: "too many authorize requests" } }],
    ["body.message", { body: { message: "too many authorize requests" } }],
  ])("prefers the server's reason from %s", (_where, extra) => {
    expect(exportErrorMessage(Object.assign(new Error("HTTP 429"), extra), "gsheet")).toBe(
      "too many authorize requests",
    );
  });

  it("prefers detail over message in the same body", () => {
    const err = Object.assign(new Error("HTTP 400"), { body: { detail: "title is required", message: "Bad Request" } });
    expect(exportErrorMessage(err, "gsheet")).toBe("title is required");
  });

  it("falls back when the server's reason says nothing useful", () => {
    const err = Object.assign(new Error("HTTP 500"), { body: { detail: "HTTP 500" } });
    expect(exportErrorMessage(err, "csv")).toBe("Couldn't export to CSV — please try again.");
  });
});
