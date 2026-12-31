import { useCallback, useEffect, useState } from 'react';
import { getActiveOwnerScope } from '../lib/ownerScopeStore';
import { fetchCustomersStrictAPI, fetchCollateralsStrictAPI, fetchContractsStrictAPI, fetchCardContractsStrictAPI, fetchOutstandingSchedulesAPI, fetchAllCreditContractsAPI, fetchPaidPrincipalMapAPI, fetchAllPledgeLoanBundlesAPI } from '../lib/api';
import { archivedCustomerIdSet, filterActiveCustomers, isCustomerArchived } from '../lib/customerStatus';
import { dueCutoffIso, type DuePeriodRow } from '../lib/duePeriod';
import { isKunnOfClosedHdtd } from '../lib/creditContract';
import type { Customer, Collateral, LoanContract, CardContract, CreditContract, PledgeBundle } from '../types';

export function useDashboardData(show: (type: 'error', message: string) => void) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [collaterals, setCollaterals] = useState<Collateral[]>([]);
  const [contracts, setContracts] = useState<LoanContract[]>([]);
  const [cardContracts, setCardContracts] = useState<CardContract[]>([]);
  const [duePeriods, setDuePeriods] = useState<DuePeriodRow[]>([]);
  const [creditContracts, setCreditContracts] = useState<CreditContract[]>([]);
  const [paidPrincipalMap, setPaidPrincipalMap] = useState<Record<number, number>>({});
  const [pledge, setPledge] = useState<PledgeBundle>({ loans: [], links: [], repayments: [], books: [] });
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const scope = getActiveOwnerScope();
      const customerRows = fetchCustomersStrictAPI(undefined, scope);
      const scopedIds = scope.kind === 'all' ? Promise.resolve(null)
        : customerRows.then(rows => rows.map(row => row.Id).sort((a, b) => a - b));
      const pledgeResult = Promise.allSettled([fetchAllPledgeLoanBundlesAPI(scope)]);
      const [resCus, resCol, resCon, resCard, resCc, resPaid] = await Promise.all([
        customerRows,
        scopedIds.then(ids => fetchCollateralsStrictAPI(scope, ids)),
        fetchContractsStrictAPI(scope, 'dashboard'),
        fetchCardContractsStrictAPI(scope, 'dashboard'),
        scopedIds.then(ids => fetchAllCreditContractsAPI(scope, ids)),
        fetchPaidPrincipalMapAPI().catch((err) => {
          show('error', `Không nạp được gốc đã thu: ${err instanceof Error ? err.message : String(err)}. Dư nợ tạm tính theo số dư ghi nhận.`);
          return {} as Record<number, number>;
        }),
      ]);

      const archivedIds = archivedCustomerIdSet(resCus);
      const isRecordOfActiveCustomer = <T extends { CustomerId: number; customer?: Customer }>(item: T) =>
        !archivedIds.has(item.CustomerId) && !isCustomerArchived(item.customer);

      const activeCus = filterActiveCustomers(resCus);
      const activeCol = resCol.filter(isRecordOfActiveCustomer);
      const activeCon = resCon.filter(isRecordOfActiveCustomer);
      const activeCard = resCard.filter(isRecordOfActiveCustomer);
      const activeCc = resCc.filter(isRecordOfActiveCustomer);

      setCustomers(activeCus);
      setCollaterals(activeCol);
      setContracts(activeCon);
      setCardContracts(activeCard);
      setCreditContracts(activeCc);
      setPaidPrincipalMap(resPaid);
      setLoadError(null);
      try {
        const [result] = await pledgeResult;
        if (result.status === 'rejected') throw result.reason;
        const rawPledge = result.value;
        setPledge({
          ...rawPledge,
          loans: rawPledge.loans.filter(l => !archivedIds.has(l.CustomerId)),
          books: rawPledge.books.filter(b => !archivedIds.has(b.CustomerId)),
        });
      } catch (err) {
        setPledge({ loans: [], links: [], repayments: [], books: [] });
        show('error', `Không nạp được khoản vay cầm cố: ${err instanceof Error ? err.message : String(err)}. Tổng dư nợ chưa gồm phần cầm cố.`);
      }

      const idsChuaTatToan = activeCon.filter(c => !c.IsSettled && !isKunnOfClosedHdtd(c, activeCc)).map(c => c.Id);
      try {
        setDuePeriods(await fetchOutstandingSchedulesAPI(idsChuaTatToan, dueCutoffIso()));
        setScheduleError(null);
      } catch (err) {
        setDuePeriods([]);
        setScheduleError(err instanceof Error ? err.message : 'Không nạp được lịch trả nợ.');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [show]);

  useEffect(() => { void fetchDashboardData(); }, [fetchDashboardData]);

  return { customers, collaterals, contracts, cardContracts, duePeriods, creditContracts,
    paidPrincipalMap, pledge, scheduleError, loadError, loading, fetchDashboardData };
}
