// Departments and the cost centers under them, for the Users & Access
// "Add a role" form.
//
// The lists are the same ones the host's Employees page filters by: every
// department an employee belongs to, and every cost center an employee is
// in. A department's cost centers are the ones its employees are in, so the
// cost-center list narrows to the department picked. Codes are shown as they
// are stored ("Engineering", "102 - Marketing - Performance"), exactly as the
// Employees page shows them.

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
const byCode = (a: string, b: string) => a.localeCompare(b);

export function buildDepartmentScopes(employees: ScopeEmployee[]): DepartmentScopeIndex {
  // department → cost center → number of employees in both
  const counts = new Map<string, Map<string, number>>();
  for (const e of employees) {
    const dept = trim(e.departmentCode);
    if (!dept) continue;
    const ccs = counts.get(dept) ?? new Map<string, number>();
    counts.set(dept, ccs);
    const cc = trim(e.costCenterCode);
    if (cc) ccs.set(cc, (ccs.get(cc) ?? 0) + 1);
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
