import { fetchCustomersStrictAPI } from '../api/customerApi';
import { fetchCollateralsStrictAPI } from '../api/collateralApi';
import { fetchAllCreditContractsAPI } from '../api/creditContractApi';
import { fetchContractsStrictAPI, fetchOutstandingSchedulesAPI, fetchPaidPrincipalForContractsAPI } from '../api/loanContractApi';
import { fetchAllPledgeLoanBundlesAPI } from '../api/pledgeLoanApi';
import { fetchCustomerClassificationAPI } from '../api/customerClassificationApi';
import { fetchMortgageContractsAPI } from '../api/mortgageContractApi';
import { filterActiveCustomers } from '../customerStatus';
import { isKunnOfClosedHdtd } from '../creditContract';
import type { Customer } from '../../types';
import { dueCutoffIso } from '../duePeriod';
import type { AlertSnapshot } from './alertData';
import type { OwnerScope } from '../ownerScope';

async function loadDepartmentAppraisal(customers: Customer[], scope: OwnerScope) {
  const [mortgages, classifications] = await Promise.all([
    fetchMortgageContractsAPI(undefined, scope),
    fetchCustomerClassificationAPI(filterActiveCustomers(customers).map(customer => customer.Id)),
  ]);
  const depositOnlyIds = new Set<number>();
  for (const [id, classification] of classifications) {
    if (classification.HasDeposit && !classification.HasLoan && !classification.HasPledge) depositOnlyIds.add(id);
  }
  return { mortgages, depositOnlyIds };
}

async function latestTrackingRows() {
  const { fetchLoanTrackingPeriods, fetchLoanTrackingRowsWithKunn } = await import('../api/loanTrackingApi');
  const [latest] = await fetchLoanTrackingPeriods();
  return latest ? fetchLoanTrackingRowsWithKunn(latest.period) : [];
}

export async function loadAlertSnapshot(today: string, scope?: OwnerScope, includeTracking = false): Promise<AlertSnapshot> {
  let trackingError: string | undefined;
  const [customers, contracts, collaterals, creditContracts, pledge, trackingRows] = await Promise.all([
    fetchCustomersStrictAPI(undefined, scope), fetchContractsStrictAPI(scope), fetchCollateralsStrictAPI(scope),
    fetchAllCreditContractsAPI(scope), fetchAllPledgeLoanBundlesAPI(scope),
    includeTracking
      ? latestTrackingRows().catch((err) => {
          trackingError = err instanceof Error ? err.message : String(err);
          return undefined;
        })
      : undefined,
  ]);
  const activeIds = contracts.filter(c => !c.IsSettled && !isKunnOfClosedHdtd(c, creditContracts)).map(c => c.Id);
  const [periods, paidPrincipalMap, departmentAppraisal] = await Promise.all([
    fetchOutstandingSchedulesAPI(activeIds, dueCutoffIso(today)),
    fetchPaidPrincipalForContractsAPI(activeIds),
    scope?.kind === 'all' ? loadDepartmentAppraisal(customers, scope) : undefined,
  ]);
  return {
    customers, contracts, collaterals, creditContracts, paidPrincipalMap, periods, today, pledge,
    departmentAppraisal, trackingRows, ...(trackingError ? { trackingError } : {}),
  };
}
