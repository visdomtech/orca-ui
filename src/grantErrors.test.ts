import { describe, expect, it } from "vitest";
import { grantSaveError } from "./grantErrors";

class HttpError extends Error {
  constructor(message: string, readonly response?: Record<string, unknown>) {
    super(message);
  }
}

describe("grantSaveError", () => {
  it("explains a user with no employee record", () => {
    const err = new HttpError("HTTP 422: Unprocessable Entity", {
      detail: "user has no employee record in this workspace; item relationship grants are employee-keyed",
    });
    expect(grantSaveError(err, "cid@doublefin.com")).toMatch(
      /^cid@doublefin\.com has no employee record/
    );
  });

  it("explains a cost center missing from the taxonomy", () => {
    const err = new HttpError("HTTP 422", {
      detail: "unknown department or cost-center code: 1 of 1 grants reference an unknown topic code",
    });
    expect(grantSaveError(err, "a@b.c")).toMatch(/Cost Centers taxonomy/);
  });

  it("passes any other reason through", () => {
    expect(grantSaveError(new Error("app scope is shared with another app"), null)).toBe(
      "Couldn't save the role: app scope is shared with another app"
    );
  });

  it("falls back to the generic message when there's no reason", () => {
    expect(grantSaveError(new HttpError("HTTP 500: Internal Server Error"), null)).toBe(
      "Failed to update grants — please try again."
    );
    expect(grantSaveError(undefined, null)).toBe("Failed to update grants — please try again.");
  });
});
