import { fetchCustomersStrictAPI } from '../api/customerApi';
import { fetchCollateralsStrictAPI } from '../api/collateralApi';
import { fetchAllCreditContractsAPI } from '../api/creditContractApi';
import { fetchContractsStrictAPI, fetchOutstandingSchedulesAPI, fetchPaidPrincipalForContractsAPI } from '../api/loanContractApi';
import { fetchAllPledgeLoanBundlesAPI } from '../api/pledgeLoanApi';
import { dueCutoffIso } from '../duePeriod';
import type { AlertSnapshot } from './alertData';
import type { OwnerScope } from '../ownerScope';

export async function loadAlertSnapshot(today: string, scope?: OwnerScope): Promise<AlertSnapshot> {
  const [customers, contracts, collaterals, creditContracts, pledge] = await Promise.all([
    fetchCustomersStrictAPI(undefined, scope), fetchContractsStrictAPI(scope), fetchCollateralsStrictAPI(scope),
    fetchAllCreditContractsAPI(scope), fetchAllPledgeLoanBundlesAPI(scope),
  ]);
  const activeIds = contracts.filter(c => !c.IsSettled).map(c => c.Id);
  const [periods, paidPrincipalMap] = await Promise.all([
    fetchOutstandingSchedulesAPI(activeIds, dueCutoffIso(today)),
    fetchPaidPrincipalForContractsAPI(activeIds),
  ]);
  return { customers, contracts, collaterals, creditContracts, paidPrincipalMap, periods, today, pledge };
}
