import type { LoanTrackingRow } from '../../types/loanTracking';
import { daysUntil } from '../utils';

export const normalizeCif = (value: string) => value.trim().replace(/^0+(?=\d+$)/, '');

export function displayLoanTrackingCode(value: string, kind: 'account' | 'cif'): string {
  return /^\d+$/.test(value) ? value.padStart(kind === 'account' ? 12 : 9, '0') : value;
}

export function uniqueOfficerByCif(rows: readonly { customerCode: string; officerCode: string }[]) {
  const candidates = new Map<string, Set<string>>();
  for (const row of rows) {
    const cif = normalizeCif(row.customerCode);
    const code = row.officerCode.trim();
    if (!cif || !code) continue;
    const codes = candidates.get(cif) ?? new Set<string>();
    codes.add(code);
    candidates.set(cif, codes);
  }
  const matches = new Map<string, string>();
  for (const [cif, codes] of candidates) {
    if (codes.size === 1) matches.set(cif, [...codes][0]);
  }
  return matches;
}

export type DateBucket = 'due' | 'five' | 'fifteen' | 'thirty';

export function dateBucket(date: string | null, today: string): DateBucket | null {
  const days = daysUntil(date, today);
  if (days === null || days > 30) return null;
  if (days <= 0) return 'due';
  if (days <= 5) return 'five';
  if (days <= 15) return 'fifteen';
  return 'thirty';
}

type LoanDates = Pick<LoanTrackingRow, 'maturity' | 'nextRateDate' | 'nextDueDate'>;

export function loansByDateBucket<T extends LoanDates>(rows: readonly T[], today: string) {
  const groups: Record<DateBucket, T[]> = { thirty: [], fifteen: [], five: [], due: [] };
  for (const row of rows) {
    const buckets = new Set([row.maturity, row.nextRateDate, row.nextDueDate].map(date => dateBucket(date, today)));
    for (const bucket of buckets) if (bucket) groups[bucket].push(row);
  }
  return groups;
}
