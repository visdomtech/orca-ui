import { describe, expect, it } from "vitest";
import { buildDepartmentScopes } from "./departmentScopes";

const summary = (idx: ReturnType<typeof buildDepartmentScopes>) =>
  idx.departments.map((d) => [d.label, d.costCenters.map((c) => c.code)]);

describe("buildDepartmentScopes", () => {
  it("lists real departments with their cost centers from the mapping", () => {
    const idx = buildDepartmentScopes({
      mappings: [
        { costCenterCode: "101", costCenterName: "101 - Marketing - Exec", departmentCode: "MKT", departmentName: "Marketing" },
        { costCenterCode: "102", costCenterName: "102 - Marketing - Performance", departmentCode: "MKT", departmentName: "Marketing" },
        { costCenterCode: "901", departmentCode: "Business Ops" },
      ],
    });
    expect(summary(idx)).toEqual([
      ["Business Ops", ["901"]],
      ["Marketing", ["101", "102"]],
    ]);
    expect(idx.costCenterLabel("101")).toBe("101 - Marketing - Exec");
    expect(idx.departmentOf("102")).toBe("MKT");
  });

  it("never offers a department as its own cost center", () => {
    // The bug: employees with departmentCode "Business Ops" became a cost
    // center called "Business Ops", which the backend rejects.
    const idx = buildDepartmentScopes({
      employees: [
        { departmentCode: "Business Ops", costCenterCode: "701" },
        { departmentCode: "Business Ops", costCenterCode: "702" },
        { departmentCode: "Administration", costCenterCode: "801" },
      ],
      costCenters: [
        { code: "701", name: "701 - Business Ops - Strategy" },
        { code: "702", name: "702 - Business Ops - Finance" },
        { code: "801", name: "801 - Administration - Exec" },
      ],
    });
    expect(summary(idx)).toEqual([
      ["Administration", ["801"]],
      ["Business Ops", ["701", "702"]],
    ]);
    expect(idx.costCenterLabel("701")).toBe("701 - Business Ops - Strategy");
  });

  it("fills in cost centers the mapping doesn't cover from employees, mapping wins", () => {
    const idx = buildDepartmentScopes({
      mappings: [{ costCenterCode: "101", departmentCode: "Marketing" }],
      employees: [
        { departmentCode: "Sales", costCenterCode: "101" },
        { departmentCode: "Sales", costCenterCode: "201" },
      ],
    });
    expect(summary(idx)).toEqual([
      ["Marketing", ["101"]],
      ["Sales", ["201"]],
    ]);
  });

  it("only offers cost centers that exist in the costcenters taxonomy", () => {
    const idx = buildDepartmentScopes({
      employees: [
        { departmentCode: "Administration", costCenterCode: "Administration" },
        { departmentCode: "Sales", costCenterCode: "201" },
      ],
      costCenters: [{ code: "201", name: "Sales - East" }],
    });
    expect(summary(idx)).toEqual([["Sales", ["201"]]]);
  });

  it("falls back to parsing legacy department codes when nothing carries a cost center", () => {
    const idx = buildDepartmentScopes({
      employees: [
        { departmentCode: "301 - Product - Exec" },
        { departmentCode: "302 - Product - Design" },
      ],
    });
    expect(summary(idx)).toEqual([["Product", ["301 - Product - Exec", "302 - Product - Design"]]]);
  });

  it("labels unknown codes with the code itself", () => {
    const idx = buildDepartmentScopes({});
    expect(idx.departments).toEqual([]);
    expect(idx.departmentLabel("X")).toBe("X");
    expect(idx.costCenterLabel("Y")).toBe("Y");
    expect(idx.departmentOf("Y")).toBe("");
  });
});
