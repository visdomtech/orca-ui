// Departments and the cost centers under them, for the Users & Access
// "Add a role" form.
//
// Built from the employee roster, like the host's Employees page filters:
// the departments employees are in, and for each, the cost centers its
// employees are in, so the cost-center list narrows to the department picked.
//
// Workspaces hold two shapes of employee data:
//   - department "Marketing", cost center "102 - Marketing - Performance"
//   - legacy: department "101 - Marketing - Exec", which is really a cost
//     center, often with no cost center of its own
// A department code shaped like a cost center ("NNN - Name - …") is read as
// that cost center, under the department its name gives ("Marketing"), so
// either shape lists each department once with its cost centers under it.

export interface ScopeEmployee {
  departmentCode?: string;
  costCenterCode?: string | null;
}

export interface ScopeOption {
  code: string;
  label: string;
}

export interface DepartmentScope extends ScopeOption {
  costCenters: ScopeOption[];
}

export interface DepartmentScopeIndex {
  departments: DepartmentScope[];
  /** Label for a department code; the code itself when unknown. */
  departmentLabel: (code: string) => string;
  /** Label for a cost-center code; the code itself when unknown. */
  costCenterLabel: (code: string) => string;
  /**
   * The department a cost center sits under: the one most of its employees
   * are in, or "" when no employee is in it.
   */
  departmentOf: (costCenterCode: string) => string;
}

const trim = (v: string | null | undefined) => (v ?? "").trim();

/** "101 - Marketing - Exec": a cost center's code. */
const COST_CENTER_SHAPE = /^\d+\s*-\s*\S/;

/** "101 - Marketing - Exec" → "Marketing"; "201 - Engineering" → "Engineering". */
export function departmentNameOf(costCenterCode: string): string {
  const parts = costCenterCode.split(/\s+-\s+/);
  return trim(parts.length >= 2 ? parts[1] : costCenterCode);
}

/** One employee's department and cost center, with the legacy shape unfolded. */
export function employeeScope(e: ScopeEmployee): { department: string; costCenter: string } {
  let department = trim(e.departmentCode);
  let costCenter = trim(e.costCenterCode);
  if (COST_CENTER_SHAPE.test(department)) {
    costCenter ||= department;
    department = departmentNameOf(department);
  }
  // A "cost center" that only repeats the department isn't one.
  if (costCenter.toLowerCase() === department.toLowerCase()) costCenter = "";
  return { department, costCenter };
}

const byCode = (a: string, b: string) => a.localeCompare(b);

export function buildDepartmentScopes(employees: ScopeEmployee[]): DepartmentScopeIndex {
  // department → cost center → number of employees in both
  const counts = new Map<string, Map<string, number>>();
  for (const e of employees) {
    const { department, costCenter } = employeeScope(e);
    if (!department) continue;
    const ccs = counts.get(department) ?? new Map<string, number>();
    counts.set(department, ccs);
    if (costCenter) ccs.set(costCenter, (ccs.get(costCenter) ?? 0) + 1);
  }

  const deptOfCC = new Map<string, { dept: string; n: number }>();
  for (const [dept, ccs] of counts) {
    for (const [cc, n] of ccs) {
      const best = deptOfCC.get(cc);
      if (!best || n > best.n || (n === best.n && dept.localeCompare(best.dept) < 0)) {
        deptOfCC.set(cc, { dept, n });
      }
    }
  }

  const departments: DepartmentScope[] = [...counts.keys()].sort(byCode).map((code) => ({
    code,
    label: code,
    costCenters: [...counts.get(code)!.keys()].sort(byCode).map((cc) => ({ code: cc, label: cc })),
  }));

  return {
    departments,
    departmentLabel: (code) => code,
    costCenterLabel: (code) => code,
    departmentOf: (cc) => deptOfCC.get(cc)?.dept ?? "",
  };
}
