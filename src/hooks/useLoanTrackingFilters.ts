import { useMemo, useState } from 'react';
import { foldVi } from '../lib/textFold';
import { todayIso } from '../lib/utils';
import { displayLoanTrackingCode, loansByDateBucket, normalizeCif, type DateBucket } from '../lib/loanTracking/management';
import { summarizeLoansByOfficer } from '../lib/loanTracking/exportWorkbook';
import type { LoanTrackingRow } from '../types/loanTracking';
import type { useReportOfficers } from './useReportOfficers';

const PAGE_SIZE = 50;

export function useLoanTrackingFilters(rows: LoanTrackingRow[], officers: ReturnType<typeof useReportOfficers>) {
  const [query, setQuery] = useState('');
  const [officer, setOfficer] = useState<string | null>(null);
  const [bucket, setBucket] = useState<DateBucket | null>(null);
  const [page, setPage] = useState(0);
  const today = todayIso();
  const managedRows = useMemo(() => rows.map(row => {
    const officerCode = officers.codes.get(normalizeCif(row.customerCode)) ?? '';
    return { ...row, officerCode, officerName: officers.names[officerCode] ?? (officerCode || 'Chưa xác định') };
  }), [rows, officers.codes, officers.names]);
  const officerGroups = useMemo(() => summarizeLoansByOfficer(managedRows), [managedRows]);
  const matched = useMemo(() => {
    const key = foldVi(query.trim());
    return managedRows.filter(row => (officer === null || row.officerCode === officer) &&
      foldVi(`${row.account} ${row.customerCode} ${displayLoanTrackingCode(row.account, 'account')} ${displayLoanTrackingCode(row.customerCode, 'cif')} ${row.customerName} ${row.officerCode} ${row.officerName} ${row.kunn?.number ?? ''}`).includes(key));
  }, [managedRows, query, officer]);
  const byDate = useMemo(() => loansByDateBucket(matched, today), [matched, today]);
  const filtered = bucket ? byDate[bucket] : matched;
  const convertedTotal = useMemo(() => filtered.reduce((sum, row) => sum + (row.convertedBalance ?? 0), 0), [filtered]);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return {
    query, setQuery, officer, setOfficer, officerGroups, bucket, byDate, setBucket, today, filtered,
    visible, convertedTotal, totalPages, currentPage, setPage, pageStart: currentPage * PAGE_SIZE,
  };
}
