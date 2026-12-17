import type { DepositKind } from '../lib/depositMovement';
import { useEffect, useMemo, useState } from 'react';
import type { DateBucket } from '../lib/loanTracking/management';
import type { Customer } from '../types';
import { fetchLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import type { OfficerNames } from '../lib/disbursementReport/officers';
import { filterSavingsReport, savingsMaturityBuckets, savingsReportRows, summarizeSavingsByOfficer } from '../lib/savingsPortfolioReport';
import type { SavingsPortfolioRow } from '../lib/savingsPortfolio';
import { reportErrorMessage } from '../lib/reports/errorMessage';

const PAGE_SIZE = 50;

export function useSavingsPortfolioFilters(rows: SavingsPortfolioRow[], customers: Customer[], today?: string) {
  const [kind, setKind] = useState<DepositKind | null>(null);
  const [bucket, setBucket] = useState<DateBucket | null>(null);
  const [query, setQuery] = useState('');
  const [officer, setOfficer] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [names, setNames] = useState<OfficerNames>({});
  const [officersLoading, setOfficersLoading] = useState(true);
  const [officersError, setOfficersError] = useState('');

  useEffect(() => {
    let active = true;
    void fetchLoanOfficersAPI().then(result => {
      if (active) setNames(result);
    }).catch(error => {
      if (active) setOfficersError(reportErrorMessage(error));
    }).finally(() => {
      if (active) setOfficersLoading(false);
    });
    return () => { active = false; };
  }, []);

  const managed = useMemo(() => savingsReportRows(rows, customers, names), [rows, customers, names]);
  const groups = useMemo(() => summarizeSavingsByOfficer(managed), [managed]);
  const selectedOfficer = groups.some(group => group.key === officer) ? officer : null;
  const matched = useMemo(() => filterSavingsReport(managed, query, selectedOfficer), [managed, query, selectedOfficer]);
  const classified = useMemo(() => kind ? matched.filter(row => row.depositKind === kind) : matched, [matched, kind]);
  const buckets = useMemo(() => savingsMaturityBuckets(classified, today), [classified, today]);
  const filtered = bucket ? buckets[bucket] : classified;
  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const current = Math.min(page, Math.max(0, pages - 1));
  const start = current * PAGE_SIZE;
  return {
    matched, kind, selectKind: (value: DepositKind | null) => { setKind(value); setPage(0); },
    bucket, buckets, selectBucket: (value: DateBucket | null) => { setBucket(value); setPage(0); },
    query, officer: selectedOfficer, groups, filtered, officersLoading, officersError,
    visible: filtered.slice(start, start + PAGE_SIZE), start, current, pages, setPage,
    search: (value: string) => { setQuery(value); setPage(0); },
    selectOfficer: (value: string | null) => { setOfficer(value); setPage(0); },
  };
}
