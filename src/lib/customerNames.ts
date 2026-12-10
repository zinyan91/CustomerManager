import { normalizeCif } from './loanTracking/management';

export interface CustomerNameSource {
  CifKh?: string | null;
  FullName?: string | null;
  ArchivedAt?: string | null;
}

export function buildCustomerNameMap(customers: readonly CustomerNameSource[]): Map<string, string> {
  const map = new Map<string, string>();
  const activeCifs = new Set<string>();
  for (const c of customers) {
    const cif = normalizeCif(c.CifKh ?? '');
    const name = (c.FullName ?? '').trim();
    if (!cif || !name) continue;
    const isActive = !c.ArchivedAt;
    if (isActive) {
      map.set(cif, name);
      activeCifs.add(cif);
    } else if (!activeCifs.has(cif) && !map.has(cif)) {
      map.set(cif, name);
    }
  }
  return map;
}

export function resolveCustomerName(
  customerCode: string,
  fallbackName: string,
  namesByCif: ReadonlyMap<string, string>,
): string {
  const cif = normalizeCif(customerCode);
  return (cif ? namesByCif.get(cif) : undefined) || fallbackName;
}

export function applyCustomerNames<T extends { customerCode: string; customerName: string }>(
  rows: readonly T[],
  namesByCif: ReadonlyMap<string, string>,
): T[] {
  if (namesByCif.size === 0) return rows.slice();
  return rows.map(row => {
    const name = resolveCustomerName(row.customerCode, row.customerName, namesByCif);
    return name === row.customerName ? row : { ...row, customerName: name };
  });
}
