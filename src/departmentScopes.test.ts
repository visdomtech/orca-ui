import { describe, expect, it } from "vitest";
import { buildDepartmentScopes } from "./departmentScopes";

const summary = (idx: ReturnType<typeof buildDepartmentScopes>) =>
  idx.departments.map((d) => [d.label, d.costCenters.map((c) => c.code)]);

describe("buildDepartmentScopes", () => {
  it("lists the departments and cost centers employees are in, like the Employees page", () => {
    const idx = buildDepartmentScopes([
      { departmentCode: "Marketing", costCenterCode: "102 - Marketing - Performance" },
      { departmentCode: "Marketing", costCenterCode: "101 - Marketing - Exec" },
      { departmentCode: "Marketing", costCenterCode: "101 - Marketing - Exec" },
      { departmentCode: "Engineering", costCenterCode: "201 - Engineering" },
      { departmentCode: "Security", costCenterCode: null },
      { departmentCode: "", costCenterCode: "999 - Orphan" },
    ]);
    expect(summary(idx)).toEqual([
      ["Engineering", ["201 - Engineering"]],
      ["Marketing", ["101 - Marketing - Exec", "102 - Marketing - Performance"]],
      ["Security", []],
    ]);
  });

  it("narrows cost centers to the department's own employees", () => {
    const idx = buildDepartmentScopes([
      { departmentCode: "Sales", costCenterCode: "501 - Sales - Exec" },
      { departmentCode: "Legal", costCenterCode: "601 - Legal" },
    ]);
    expect(idx.departments.find((d) => d.code === "Sales")?.costCenters.map((c) => c.code)).toEqual([
      "501 - Sales - Exec",
    ]);
  });

  it("files a shared cost center under the department most of its people are in", () => {
    const idx = buildDepartmentScopes([
      { departmentCode: "HR", costCenterCode: "701 - People" },
      { departmentCode: "Administration", costCenterCode: "701 - People" },
      { departmentCode: "Administration", costCenterCode: "701 - People" },
    ]);
    expect(idx.departmentOf("701 - People")).toBe("Administration");
    expect(idx.departmentOf("unknown")).toBe("");
  });

  it("reads a cost-center-shaped department as that cost center, under its department", () => {
    // Legacy workspaces: departmentCode holds the cost center itself.
    const idx = buildDepartmentScopes([
      { departmentCode: "101 - Marketing - Exec" },
      { departmentCode: "102 - Marketing - Performance", costCenterCode: "102 - Marketing - Performance" },
      { departmentCode: "201 - Engineering", costCenterCode: "" },
    ]);
    expect(summary(idx)).toEqual([
      ["Engineering", ["201 - Engineering"]],
      ["Marketing", ["101 - Marketing - Exec", "102 - Marketing - Performance"]],
    ]);
    expect(idx.departmentOf("101 - Marketing - Exec")).toBe("Marketing");
  });

  it("never lists a department as its own cost center", () => {
    const idx = buildDepartmentScopes([{ departmentCode: "Marketing", costCenterCode: "Marketing" }]);
    expect(summary(idx)).toEqual([["Marketing", []]]);
  });

  it("trims codes and ignores blanks", () => {
    const idx = buildDepartmentScopes([{ departmentCode: "  Product ", costCenterCode: " 301 - Product " }]);
    expect(summary(idx)).toEqual([["Product", ["301 - Product"]]]);
  });
});
