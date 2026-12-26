import type { CreditContract, LoanContract } from '../types';
import { hdtdLifecycle, kunnsOfCreditContract } from './creditContract';
import { isRevolvingCredit } from './loanProductRules';
import { daysUntil, getMasterHdtdNumber, toIsoDate } from './utils';

export const HDTD_EXPIRY_ALERT_DAYS = 45;

export interface HdtdExpiryItem {
  key: string;
  hdtdId: number | null;
  masterNo: string;
  contract: LoanContract;
  endDateStr: string;
  daysLeft: number | null;
}

type HdtdDates = Pick<CreditContract, 'Id' | 'CustomerId' | 'ContractStartDate' | 'ContractEndDate'>;

function isNewerThan(candidate: HdtdDates, old: HdtdDates): boolean {
  const start = toIsoDate(candidate.ContractStartDate);
  const oldStart = toIsoDate(old.ContractStartDate);
  if (start && oldStart) return start > oldStart;
  const end = toIsoDate(candidate.ContractEndDate);
  const oldEnd = toIsoDate(old.ContractEndDate);
  return !!end && !!oldEnd && end > oldEnd;
}

function isRevolvingMethod(loanMethod?: string | null): boolean {
  if (isRevolvingCredit(loanMethod)) return true;
  return !!loanMethod && /hạn mức/i.test(loanMethod) && !/từng lần/i.test(loanMethod);
}

export function findRenewingHdtd(
  old: HdtdDates,
  creditContracts: CreditContract[],
  today: string
): CreditContract | undefined {
  if (old.Id > 0) {
    const explicit = creditContracts.find(
      c => c.Id !== old.Id
        && c.CustomerId === old.CustomerId
        && !c.IsClosed
        && c.RenewsCreditContractId === old.Id
    );
    if (explicit) return explicit;
  }

  return creditContracts.find(c => {
    if (c.Id === old.Id || c.CustomerId !== old.CustomerId) return false;
    if (c.RenewsCreditContractId && c.RenewsCreditContractId !== old.Id) return false;
    if (!isRevolvingMethod(c.LoanMethod)) return false;
    const state = hdtdLifecycle(c, today);
    return (state === 'active' || state === 'expiring_soon') && isNewerThan(c, old);
  });
}

export function buildHdtdExpiryList(
  activeKunns: LoanContract[],
  creditContracts: CreditContract[],
  today: string,
  windowDays: number = HDTD_EXPIRY_ALERT_DAYS,
  allKunns?: LoanContract[],
): HdtdExpiryItem[] {
  const byId = new Map(creditContracts.map(cc => [cc.Id, cc]));
  const byCustomerNumber = new Map(creditContracts.map(cc => [`${cc.CustomerId}|${cc.HdtdNumber}`, cc]));
  const rows = new Map<string, HdtdExpiryItem>();

  for (const c of activeKunns) {
    if (!isRevolvingMethod(c.LoanMethod)) continue;

    const prefix = getMasterHdtdNumber(c);
    const parent = (c.CreditContractId ? byId.get(c.CreditContractId) : undefined)
      || byCustomerNumber.get(`${c.CustomerId}|${prefix}`);
    if (parent?.IsClosed) continue;
    if (parent?.LoanMethod && !isRevolvingMethod(parent.LoanMethod)) continue;

    const dates: HdtdDates = parent ?? {
      Id: -1, CustomerId: c.CustomerId,
      ContractStartDate: c.ContractStartDate, ContractEndDate: c.ContractEndDate,
    };
    if (findRenewingHdtd(dates, creditContracts, today)) continue;

    const endDateStr = toIsoDate(dates.ContractEndDate) || '';
    const key = parent ? `hdtd:${parent.Id}` : `kh:${c.CustomerId}|${prefix}`;
    const effectiveContract = parent?.ContractAmount !== undefined && parent?.ContractAmount !== null && parent.ContractAmount > 0
      ? { ...c, ContractAmount: parent.ContractAmount }
      : c;
    const current = rows.get(key);
    if (!current || (effectiveContract.ContractAmount ?? 0) > (current.contract.ContractAmount ?? 0)) {
      rows.set(key, {
        key,
        hdtdId: parent?.Id ?? null,
        masterNo: parent?.HdtdNumber || prefix,
        contract: effectiveContract,
        endDateStr,
        daysLeft: daysUntil(endDateStr, today),
      });
    }
  }

  const knownKunns = allKunns ?? activeKunns;
  const creditContractIds = new Set(creditContracts.map(cc => cc.Id));
  for (const cc of creditContracts) {
    if (cc.IsClosed || !isRevolvingMethod(cc.LoanMethod)) continue;
    const key = `hdtd:${cc.Id}`;
    if (rows.has(key)) continue;
    if (kunnsOfCreditContract(cc, knownKunns, creditContractIds).length > 0) continue;
    if (findRenewingHdtd(cc, creditContracts, today)) continue;

    const endDateStr = toIsoDate(cc.ContractEndDate) || '';
    rows.set(key, {
      key,
      hdtdId: cc.Id,
      masterNo: cc.HdtdNumber,
      contract: {
        Id: -cc.Id,
        CustomerId: cc.CustomerId,
        CreditContractId: cc.Id,
        ContractNumber: cc.HdtdNumber,
        ContractType: 0,
        LoanMethod: cc.LoanMethod,
        ContractAmount: cc.ContractAmount ?? 0,
        ContractStartDate: cc.ContractStartDate,
        ContractEndDate: cc.ContractEndDate,
        IsSettled: false,
      } as LoanContract,
      endDateStr,
      daysLeft: daysUntil(endDateStr, today),
    });
  }

  return [...rows.values()]
    .filter(r => r.daysLeft !== null && r.daysLeft <= windowDays)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
}
