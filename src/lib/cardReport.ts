import { cardPolicyOf } from './cardContract';
import { CARD_FEE_PROFILES } from './cardFeeProfiles';

const productNames = new Map(CARD_FEE_PROFILES.map(profile => [profile.productMan.split(' - ')[0], profile.cardType]));
const debitCodes = new Set(['NP_VCCS', 'MCD_STAND']);

export function isDebitReportCard(plasticCode: string): boolean {
  return debitCodes.has(plasticCode.split(' - ')[0].trim().toUpperCase());
}

export function readCardReportRow(read: (key: string) => unknown) {
  const text = (key: string) => String(read(key) ?? '').trim();
  const productPlan = text('PRODUC PLAN').toUpperCase();
  const policyCode = text('CREDIT POLICY');
  const policy = cardPolicyOf(policyCode);
  const creditLimitText = text('CREDIT LIMIT');
  const amount = Number(creditLimitText.replaceAll(',', ''));
  return {
    cif: text('CIF'),
    customerName: text('CUST NAME'),
    productPlan,
    productName: productNames.get(productPlan) ?? '',
    status: text('PLASTIC STATUS'),
    plasticCode: text('PLASTIC CODE'),
    creditLimit: creditLimitText && Number.isFinite(amount) ? amount : null,
    policyCode,
    policyName: policy?.subject ?? '',
  };
}

export type CardReportRow = ReturnType<typeof readCardReportRow>;
