// Departments and the cost centers under them, for the Users & Access
// "Add a role" form.
//
// Orca models a department as a folder of cost centers (orcaagents ADR-0015):
// `departments` and `costcenters` are separate taxonomies, and
// `orca.taxonomy_mappings` puts each cost center under exactly one department.
// A grant's cost-center code must be a `costcenters` topic code, or the
// backend rejects the whole write ("unknown topic code").
//
// Sources, most authoritative first:
//   1. the admin mapping list (GET /headcount/admin/taxonomy-mappings/departments)
//   2. employees' own (departmentCode, costCenterCode) pairs, for cost centers
//      the mapping doesn't cover yet
//   3. legacy data only — no mapping and no employee carries a cost center:
//      department codes shaped "301 - Product - Exec" are cost centers, grouped
//      under their middle segment ("Product").
// When the `costcenters` taxonomy could be read, only its codes are offered,
// so nothing the form offers can be rejected.

export interface ScopeTopic {
  code: string;
  name?: string;
}

export interface DepartmentCostCenterLink {
  costCenterCode: string;
  costCenterName?: string;
  departmentCode: string;
  departmentName?: string;
}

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
  /** The department a cost center sits under, or "" when unknown. */
  departmentOf: (costCenterCode: string) => string;
}

const trim = (v: string | null | undefined) => (v ?? "").trim();

/** "301 - Product - Exec" → "Product". Codes without the shape map to themselves. */
export function legacyDepartmentName(code: string): string {
  const parts = code.split(" - ");
  return trim(parts.length >= 2 ? parts[1] : code);
}

export function buildDepartmentScopes({
  mappings = [],
  employees = [],
  departments = [],
  costCenters = [],
}: {
  mappings?: DepartmentCostCenterLink[];
  employees?: ScopeEmployee[];
  departments?: ScopeTopic[];
  costCenters?: ScopeTopic[];
}): DepartmentScopeIndex {
  const deptNames = new Map<string, string>();
  const ccNames = new Map<string, string>();
  for (const t of departments) if (trim(t.code) && trim(t.name)) deptNames.set(t.code, trim(t.name));
  for (const t of costCenters) if (trim(t.code) && trim(t.name)) ccNames.set(t.code, trim(t.name));

  const knownCCs = new Set(costCenters.map((t) => t.code).filter(Boolean));
  const isKnownCC = (code: string) => knownCCs.size === 0 || knownCCs.has(code);

  const deptOfCC = new Map<string, string>();
  for (const m of mappings) {
    const cc = trim(m.costCenterCode);
    const dept = trim(m.departmentCode);
    if (!cc || !dept || deptOfCC.has(cc)) continue;
    deptOfCC.set(cc, dept);
    if (trim(m.costCenterName) && !ccNames.has(cc)) ccNames.set(cc, trim(m.costCenterName));
    if (trim(m.departmentName) && !deptNames.has(dept)) deptNames.set(dept, trim(m.departmentName));
  }

  const employeesCarryCC = employees.some((e) => trim(e.costCenterCode));
  for (const e of employees) {
    const cc = trim(e.costCenterCode);
    const dept = trim(e.departmentCode);
    if (cc && dept && !deptOfCC.has(cc) && isKnownCC(cc)) deptOfCC.set(cc, dept);
  }

  if (deptOfCC.size === 0 && !employeesCarryCC) {
    for (const e of employees) {
      const full = trim(e.departmentCode);
      const dept = legacyDepartmentName(full);
      if (full && dept && !deptOfCC.has(full) && isKnownCC(full)) deptOfCC.set(full, dept);
    }
  }

  const departmentLabel = (code: string) => deptNames.get(code) ?? code;
  const costCenterLabel = (code: string) => ccNames.get(code) ?? code;
  const byLabel = (a: ScopeOption, b: ScopeOption) =>
    a.label.localeCompare(b.label) || a.code.localeCompare(b.code);

  const grouped = new Map<string, ScopeOption[]>();
  for (const [cc, dept] of deptOfCC) {
    const list = grouped.get(dept) ?? [];
    list.push({ code: cc, label: costCenterLabel(cc) });
    grouped.set(dept, list);
  }
  const scopes: DepartmentScope[] = [...grouped].map(([code, ccs]) => ({
    code,
    label: departmentLabel(code),
    costCenters: ccs.sort(byLabel),
  }));

  return {
    departments: scopes.sort(byLabel),
    departmentLabel,
    costCenterLabel,
    departmentOf: (cc: string) => deptOfCC.get(cc) ?? "",
  };
}
