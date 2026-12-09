import type { CreditContract, LoanContract, RateAdjustmentHistoryItem } from '../types';
import { getContractRateHistory, getMasterHdtdNumber, parseMoneyInput, formatMoneyInput, formatMoneyWith, stripLegacyNoteBlobs, todayIso } from './utils';
import { buildContractRateTimeline, buildRateFields, resolveRateModeOf } from './rateResolution';
import { findKunnCreditContract, loanMethodOfKunn, hdtdEffectiveDatesOf } from './creditContract';
import { buildDueDateSequence, generateSchedule, isBulletPrincipal, maturityDateOf, parseKunnTenorMonths, roundPrincipalCore } from './loanMath';
import { isPrincipalRepaymentLocked, usesHdtdTenor } from './kunnFormRules';

export const LOAN_METHODS = [
  'Hạn mức tín dụng',
  'Hạn mức tín dụng từng lần',
  'Cho vay từng lần',
  'Hạn mức thẻ tín dụng',
  'Cầm cố sổ tiết kiệm',
];

export type RateMode = 'pref' | 'base';

export interface KunnFormFields {
  hdtdNumber: string;
  kunnNumber: string;
  contract: Partial<LoanContract>;
  creditLimit: string;
  creditLimitCode: string;
  creditLimitAmount: string;
  loanAmount: string;
  currentBalance: string;
  ratePreferential: string;
  ratePreferentialMonths: string;
  rateBase: string;
  rateMargin: string;
  rateFloor: string;
  rateMode: RateMode;
  conditionSurcharge: string;
  monthlyPrincipal: string;
  rateHistory: RateAdjustmentHistoryItem[];
  collateralIds: number[];
}

export function rateToInput(v?: number | null): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '';
  return Number((v * 100).toFixed(4)).toString();
}

export function intToInput(v?: number | null): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '';
  return String(v);
}

function money(v?: number | null): string {
  return v ? formatMoneyInput(String(v)) : '';
}

export function contractToFormFields(c: LoanContract, creditContracts: CreditContract[]): KunnFormFields {
  const parent = findKunnCreditContract(c, creditContracts);
  const collateralIds = c.CollateralIds
    ? c.CollateralIds.split(',').map(id => parseInt(id.trim(), 10)).filter(id => !Number.isNaN(id))
    : c.CollateralId ? [c.CollateralId] : [];

  return {
    hdtdNumber: parent?.HdtdNumber?.trim() || getMasterHdtdNumber(c),
    kunnNumber: c.ContractNumber || '',
    contract: {
      Id: c.Id,
      CustomerId: c.CustomerId,
      CreditContractId: parent?.Id ?? c.CreditContractId ?? null,
      ContractNumber: c.ContractNumber,
      ContractType: c.ContractType,
      LoanMethod: loanMethodOfKunn(c, creditContracts),
      InterestRate: c.InterestRate,
      DebtGroup: c.DebtGroup ?? 1,
      ContractStartDate: c.ContractStartDate ?? '',
      ContractEndDate: c.ContractEndDate ?? '',
      LoanTenorMonths: c.LoanTenorMonths ?? undefined,
      DisbursementDate: c.DisbursementDate ?? '',
      KunnDueDate: c.KunnDueDate ?? '',
      KunnTenor: c.KunnTenor ?? '',
      RepaymentStartDate: c.RepaymentStartDate ?? '',
      PrincipalRepaymentStartDate: c.PrincipalRepaymentStartDate ?? null,
      LoanPurposeType: c.LoanPurposeType ?? '',
      LoanPurpose: c.LoanPurpose ?? '',
      PrincipalRepaymentMethod: c.PrincipalRepaymentMethod || 'Trả đều hàng tháng',
      InterestRepaymentMethod: c.InterestRepaymentMethod || 'Trả hàng tháng theo dư nợ giảm dần',
      PrincipalGracePeriodMonths: c.PrincipalGracePeriodMonths ?? 0,
      InterestGracePeriodMonths: c.InterestGracePeriodMonths ?? 0,
      IsSettled: c.IsSettled ?? false,
      IsRestructured: c.IsRestructured ?? false,
    },
    creditLimit: money(c.ContractAmount),
    creditLimitCode: c.CreditLimitCode || '',
    creditLimitAmount: money(c.CreditLimitAmount),
    loanAmount: money(c.LoanAmount),
    currentBalance: money(c.CurrentBalance),
    ratePreferential: rateToInput(c.PreferentialRate),
    ratePreferentialMonths: intToInput(c.PreferentialPeriodMonths),
    rateBase: rateToInput(c.BaseRate),
    rateMargin: rateToInput(c.MarginRate),
    rateFloor: rateToInput(c.RateFloorAnnual),
    rateMode: resolveRateModeOf(c),
    conditionSurcharge: (c.PenaltySurcharge != null && c.PenaltySurcharge > 0) ? c.PenaltySurcharge.toString() : '0',
    monthlyPrincipal: money(c.MonthlyPrincipalAmount),
    rateHistory: getContractRateHistory(c),
    collateralIds,
  };
}

export function blankFormFields(customerId?: number): KunnFormFields {
  return {
    hdtdNumber: '',
    kunnNumber: '',
    contract: {
      CustomerId: customerId,
      ContractType: 0,
      DebtGroup: 1,
      PrincipalRepaymentMethod: 'Gốc trả cuối kỳ',
      InterestRepaymentMethod: 'Trả hàng tháng theo dư nợ thực tế',
      PrincipalGracePeriodMonths: 0,
      InterestGracePeriodMonths: 0,
      IsSettled: false,
      IsRestructured: false,
    },
    creditLimit: '',
    creditLimitCode: '',
    creditLimitAmount: '',
    loanAmount: '',
    currentBalance: '',
    ratePreferential: '',
    ratePreferentialMonths: '',
    rateBase: '',
    rateMargin: '',
    rateFloor: '',
    rateMode: 'pref',
    conditionSurcharge: '0',
    monthlyPrincipal: '',
    rateHistory: [],
    collateralIds: [],
  };
}

export function nextKunnNumberFor(hdtdNumber: string, contracts: LoanContract[]): string {
  const hdtd = hdtdNumber.trim();
  if (!hdtd) return 'HĐTD-01/GNN-01';
  const existingCount = contracts.filter(
    c => getMasterHdtdNumber(c).toLowerCase() === hdtd.toLowerCase()
  ).length;
  return `${hdtd}/GNN-${(existingCount + 1).toString().padStart(2, '0')}`;
}

export function inheritMissingKunnTenor<T extends Partial<LoanContract>>(
  contract: T,
  parent?: Pick<CreditContract, 'LoanTenorMonths'>,
): T {
  const months = parent?.LoanTenorMonths ?? 0;
  if (!usesHdtdTenor(contract.LoanMethod) || months <= 0 ||
      parseKunnTenorMonths(contract.KunnTenor) > 0 || (contract.LoanTenorMonths ?? 0) > 0) return contract;

  return { ...contract, LoanTenorMonths: months, KunnTenor: `${months} tháng` };
}

export function kunnScheduleInputs(contract: Partial<LoanContract>) {
  const bullet = isBulletPrincipal(contract);
  const firstPrincipal = bullet ? null : contract.PrincipalRepaymentStartDate || null;
  return {
    loanAmount: contract.LoanAmount || 0,
    disbursement: contract.DisbursementDate || undefined,
    firstPayment: contract.RepaymentStartDate || contract.DisbursementDate || '',
    firstPrincipal,
    periods: parseKunnTenorMonths(contract.KunnTenor) || contract.LoanTenorMonths || 12,
    bullet,
    monthlyPrincipal: contract.MonthlyPrincipalAmount || undefined,
    grace: firstPrincipal ? 0 : contract.PrincipalGracePeriodMonths || 0,
    maturity: maturityDateOf(contract),
  };
}

export function kunnPrincipalPlan(contract: Partial<LoanContract>) {
  const plan = kunnScheduleInputs(contract);
  if (!plan.firstPrincipal) {
    return { totalPeriods: parseKunnTenorMonths(contract.KunnTenor) || contract.LoanTenorMonths || 0, graceMonths: plan.grace };
  }
  const dueDates = plan.firstPayment
    ? buildDueDateSequence(plan.firstPayment, plan.periods, plan.disbursement, plan.maturity)
    : [];
  return {
    totalPeriods: dueDates.length,
    graceMonths: dueDates.indexOf(plan.firstPrincipal),
    regularPeriods: Math.min(dueDates.length, plan.periods),
  };
}

export function generateKunnSchedule(contract: LoanContract) {
  const plan = kunnScheduleInputs(contract);
  return generateSchedule(
    contract.Id, plan.loanAmount, contract.InterestRate || 0, plan.firstPayment || todayIso(),
    plan.periods, plan.bullet, plan.disbursement, plan.monthlyPrincipal, plan.grace,
    0, 0, 'reduce_monthly', undefined, undefined, plan.maturity, buildContractRateTimeline(contract), plan.firstPrincipal,
  );
}

function cleanDate(d?: string | null): string | null {
  return (d && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) ? d.trim() : null;
}

export interface LoanAmountCheck {
  ok: boolean;
  message?: string;
}

export function checkLoanAmount(loanAmount: number): LoanAmountCheck {
  if (!Number.isFinite(loanAmount) || loanAmount <= 0) {
    return { ok: false, message: 'Số tiền vay (KUNN) phải lớn hơn 0.' };
  }
  return { ok: true };
}

export const MONTHLY_PRINCIPAL_TOLERANCE = 100_000;

export interface MonthlyPrincipalCheckInput {
  declared: number | null;
  loanAmount: number;
  totalPeriods: number;
  regularPeriods?: number;
  graceMonths: number;
  isBullet: boolean;
}

export interface MonthlyPrincipalCheck {
  ok: boolean;
  message?: string;
  quotient: number;
  suggested: number;
}

function matchesPrincipalQuotient(declared: number, quotient: number): boolean {
  const step = MONTHLY_PRINCIPAL_TOLERANCE;
  return declared >= Math.floor(quotient / step) * step && declared <= Math.ceil(quotient / step) * step;
}

export function checkMonthlyPrincipal(input: MonthlyPrincipalCheckInput): MonthlyPrincipalCheck {
  const repayPeriods = Math.max(1, input.totalPeriods - input.graceMonths);
  const quotient = input.loanAmount > 0 ? input.loanAmount / repayPeriods : 0;
  const suggested = quotient > 0 ? roundPrincipalCore(quotient) : 0;
  const base = { quotient, suggested };

  if (input.isBullet) return { ok: true, ...base };
  if (input.declared === null || input.declared === 0) return { ok: true, ...base };

  if (input.declared < 0) {
    return { ok: false, message: 'Gốc mỗi kỳ không thể là số âm.', ...base };
  }

  if (quotient <= 0 || input.totalPeriods <= 0) return { ok: true, ...base };

  const regularRepayPeriods = (input.regularPeriods ?? input.totalPeriods) - input.graceMonths;
  const payoffBeforeMaturity = regularRepayPeriods > 0 && regularRepayPeriods < repayPeriods &&
    Math.ceil(input.loanAmount / input.declared) === regularRepayPeriods &&
    matchesPrincipalQuotient(input.declared, input.loanAmount / regularRepayPeriods);
  if (!matchesPrincipalQuotient(input.declared, quotient) && !payoffBeforeMaturity) {
    return {
      ok: false,
      message:
        `Gốc mỗi kỳ ${formatMoneyWith(input.declared)}đ không khớp với số tiền vay ` +
        `${formatMoneyWith(input.loanAmount)}đ chia ${repayPeriods} kỳ trả gốc ` +
        `(${formatMoneyWith(Math.round(quotient))}đ/kỳ). ` +
        `Ba con số này phải nhất quán — kiểm lại GNN xem sai ở số tiền vay, kỳ hạn hay gốc mỗi kỳ. ` +
        `Hệ thống tự tính ra ${formatMoneyWith(suggested)}đ.`,
      ...base,
    };
  }

  return { ok: true, ...base };
}

export interface KunnPayloadInput {
  fields: KunnFormFields;
  customerId: number;
  contractNumber: string;
  prefPercent: number;
  basePercent: number;
  marginPercent: number;
  activeRatePercent: number;
  creditContracts?: Pick<CreditContract, 'Id' | 'ContractStartDate' | 'ContractEndDate' | 'LoanMethod'>[];
}

export function buildKunnPayload({
  fields, customerId, contractNumber,
  prefPercent, basePercent, marginPercent, activeRatePercent,
  creditContracts,
}: KunnPayloadInput): Partial<LoanContract> {
  const parent = creditContracts?.find(cc => cc.Id === fields.contract.CreditContractId);
  const loanMethod = parent?.LoanMethod?.trim() || fields.contract.LoanMethod;
  const lockNewPrincipal = fields.contract.Id == null && isPrincipalRepaymentLocked(loanMethod);
  const hanHdtd = hdtdEffectiveDatesOf(
    { CreditContractId: fields.contract.CreditContractId ?? null },
    creditContracts || []
  );
  const creditLimit = parseMoneyInput(fields.creditLimit);
  const loanAmount = parseMoneyInput(fields.loanAmount);
  const hasExplicitBalance = fields.currentBalance.trim() !== '';
  const currentBalance = fields.contract.IsSettled
    ? 0
    : (hasExplicitBalance ? parseMoneyInput(fields.currentBalance) : loanAmount);

  const hasPrefInput = fields.ratePreferential.trim() !== '' || prefPercent > 0;
  const hasBaseInput = fields.rateBase.trim() !== '' || basePercent > 0;
  const prefDec = hasPrefInput ? prefPercent / 100 : undefined;
  const baseDec = hasBaseInput ? basePercent / 100 : undefined;
  const normalDec = hasBaseInput || (basePercent + marginPercent) !== 0
    ? (basePercent + marginPercent) / 100
    : undefined;

  const configuredOpeningRate = fields.rateMode === 'pref' ? prefDec : normalDec;
  const keepsFixedOpeningRate = fields.rateMode === 'pref' && prefDec !== undefined && Number(fields.ratePreferentialMonths) <= 0;
  const interestRate = keepsFixedOpeningRate ? prefDec : (activeRatePercent > 0
    ? activeRatePercent / 100
    : (configuredOpeningRate ?? prefDec ?? normalDec ?? baseDec ?? fields.contract.InterestRate ?? undefined));

  const noteText = stripLegacyNoteBlobs(fields.contract.Note || '');

  return {
    ...fields.contract,
    LoanMethod: loanMethod,
    ...(lockNewPrincipal ? { PrincipalRepaymentMethod: 'Gốc trả cuối kỳ' } : {}),
    CustomerId: customerId,
    ContractNumber: contractNumber,

    ContractStartDate: hanHdtd?.startDate ?? cleanDate(fields.contract.ContractStartDate),
    ContractEndDate: hanHdtd?.endDate ?? cleanDate(fields.contract.ContractEndDate),
    DisbursementDate: cleanDate(fields.contract.DisbursementDate),
    KunnDueDate: cleanDate(fields.contract.KunnDueDate),
    RepaymentStartDate: cleanDate(fields.contract.RepaymentStartDate),
    ...(fields.contract.PrincipalRepaymentStartDate !== undefined && {
      PrincipalRepaymentStartDate: lockNewPrincipal || isBulletPrincipal(fields.contract)
        ? null
        : cleanDate(fields.contract.PrincipalRepaymentStartDate),
    }),

    Note: noteText || null,
    RateHistory: fields.rateHistory.length > 0 ? fields.rateHistory : null,
    CollateralIds: fields.collateralIds.length > 0 ? fields.collateralIds.join(',') : null,
    PenaltySurcharge: parseFloat(fields.conditionSurcharge) || 0,

    ContractAmount: creditLimit,
    LoanAmount: loanAmount,
    CurrentBalance: currentBalance,

    MonthlyPrincipalAmount: lockNewPrincipal || isBulletPrincipal(fields.contract)
      ? null
      : (parseMoneyInput(fields.monthlyPrincipal) || null),

    CreditLimitCode: fields.creditLimitCode.trim() || null,
    CreditLimitAmount: fields.creditLimitCode.trim()
      ? (parseMoneyInput(fields.creditLimitAmount) || null)
      : null,

    ...buildRateFields(fields.rateMode, {
      prefPercent: hasPrefInput ? prefPercent : null,
      prefMonths: parseInt(fields.ratePreferentialMonths, 10) || 0,
      basePercent: hasBaseInput ? basePercent : null,
      marginPercent,
      floorPercent: fields.rateFloor.trim() === '' ? null : parseFloat(fields.rateFloor) || 0,
    }),
    InterestRate: interestRate,

    CollateralId: fields.collateralIds.length > 0 ? fields.collateralIds[0] : null,
  };
}
