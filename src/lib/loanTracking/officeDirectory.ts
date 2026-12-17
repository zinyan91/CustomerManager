import type { Customer } from '../../types';
import type { LoanTrackingRow } from '../../types/loanTracking';
import { buildOfficerNames, type LoanOfficer, type OfficerNames } from '../disbursementReport/officers';
import { normalizeCif, uniqueOfficerByCif } from './management';

type Entry = { customerCode: string; officerCode: string };
type Period = { period: string; rows: Entry[] };
type Assignment = Pick<Customer, 'CifKh' | 'ManagerCif' | 'OfficerCode' | 'OwnerId' | 'ArchivedAt'>;
type Staff = Pick<LoanOfficer, 'code' | 'name' | 'userId'>;
type Role = { UserId: string; FullName: string | null; Role: string };

export function officerDirectory(customers: Assignment[], staff: Staff[], roles: Role[],
  imports: Period[], transactions: Period[], cutoff?: string) {
  const names = { ...buildOfficerNames(staff) };
  const canonical = new Map(staff.map(s => [normalizeCif(s.code), s.code]));
  const code = (raw?: string | null) => canonical.get(normalizeCif(raw ?? '')) ?? raw?.trim() ?? '';
  const linked = new Map<string, Set<string>>();
  for (const s of staff) {
    if (!s.userId) continue;
    const ids = linked.get(s.userId) ?? new Set<string>();
    ids.add(s.code);
    linked.set(s.userId, ids);
  }
  const owners = new Map<string, string>();
  for (const [id, ids] of linked) if (ids.size === 1) owners.set(id, [...ids][0]);
  for (const role of roles) {
    if (role.Role !== 'user' || linked.has(role.UserId) || !role.FullName?.trim()) continue;
    const key = 'crm-' + role.UserId;
    owners.set(role.UserId, key);
    names[key] = role.FullName.trim();
  }
  const active = customers.filter(c => !c.ArchivedAt && c.CifKh);
  const fromCrm = (pick: (customer: Assignment) => string | undefined | null) =>
    uniqueOfficerByCif(active.map(c => ({ customerCode: c.CifKh, officerCode: code(pick(c)) })));
  const fromRows = (rows: Entry[]) => uniqueOfficerByCif(rows.map(r => ({
    customerCode: r.customerCode, officerCode: code(r.officerCode),
  })));
  const explicit = fromCrm(c => c.ManagerCif);
  const assigned = fromCrm(c => c.OfficerCode);
  const primary = new Map([...assigned, ...explicit]);
  const day = cutoff ?? imports.at(-1)?.period;
  const current = imports.find(r => r.period === day);
  const eligible = transactions.filter(r => !cutoff || r.period <= cutoff);
  const latest = eligible.at(-1);
  const historic = [...imports.filter(r => day && r.period < day), ...eligible.slice(0, -1)];
  const codes = new Map([
    ...fromRows(historic.flatMap(r => r.rows)),
    ...fromCrm(c => owners.get(c.OwnerId ?? '')),
    ...fromRows(latest?.rows ?? []),
    ...fromRows(current?.rows ?? []),
    ...primary,
  ]);
  return { codes, names, primary, canonical };
}

export function managedLoan(row: LoanTrackingRow, directory: {
  codes: Map<string, string>; names: OfficerNames; primary?: Map<string, string>; canonical?: Map<string, string>;
}) {
  const cif = normalizeCif(row.customerCode);
  const raw = row.sourceOfficerCode?.trim();
  const source = raw ? directory.canonical?.get(normalizeCif(raw)) ?? raw : undefined;
  const officerCode = directory.primary?.get(cif) ?? source ?? directory.codes.get(cif) ?? '';
  return { ...row, officerCode, officerName: directory.names[officerCode] ?? (officerCode || 'Chưa xác định') };
}
