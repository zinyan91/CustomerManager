import { cardPolicyOf, parseCardContractNumber } from './cardContract';
import { CARD_FEE_PROFILES } from './cardFeeProfiles';
import type { Customer, CardContract } from '../types';
import type { ImportedCard } from './api/cardDirectoryApi';
import { normalizeCif } from './loanTracking/management';

const productNames = new Map(CARD_FEE_PROFILES.map(profile => [profile.productMan.split(' - ')[0], profile.cardType]));
const debitCodes = new Set(['NP_VCCS', 'MCD_STAND']);
export const cardReportProductName = (productPlan: string) => productNames.get(productPlan) ?? productPlan;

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
  const contractNumber = (text('CARD CONTRACT NUMBER') || text('SO HOP DONG THE') || text('SO HD THE')).toUpperCase();
  return {
    cardId: text('CARD ID'),
    contractNumber: parseCardContractNumber(contractNumber) ? contractNumber : null,
    cif: text('CIF'),
    customerName: text('CUST NAME'),
    productPlan,
    productName: productNames.get(productPlan) ?? '',
    status: text('PLASTIC STATUS'),
    plasticCode: text('PLASTIC CODE'),
    creditLimit: creditLimitText && Number.isFinite(amount) && amount >= 0 ? amount : null,
    policyCode,
    policyName: policy?.subject ?? '',
  };
}

export type CardReportRow = ReturnType<typeof readCardReportRow>;

export function validateCardDirectoryImport(rows: readonly CardReportRow[]) {
  for (const [index, row] of rows.entries()) {
    if (!/^[A-Za-z0-9_-]{1,15}$/.test(row.cardId)) throw new Error(`Thẻ mở thứ ${index + 1} thiếu CARD ID hợp lệ.`);
    if (!/^\d{1,9}$/.test(row.cif) || !/[^0]/.test(row.cif) || !row.customerName) {
      throw new Error(`Thẻ mở thứ ${index + 1} thiếu CIF hoặc tên khách hàng.`);
    }
  }
}

export interface CardPortfolioRow {
  id: string;
  cif: string;
  name: string;
  customerId: number | null;
  contractNumber: string | null;
  product: string;
  status: string;
  plasticCode: string;
  limit: number | null;
  policy: string;
  contract?: CardContract;
  imported?: ImportedCard;
}

export function combineCardPortfolio(
  customers: Customer[], contracts: CardContract[], imported: ImportedCard[],
): CardPortfolioRow[] {
  const byCif = new Map(customers.map(c => [normalizeCif(c.CifKh), c]));
  const byId = new Map(customers.map(c => [c.Id, c]));
  const key = (id: number | null, number: string | null | undefined) => `${id ?? ''}:${number?.trim().toUpperCase() ?? ''}`;
  const official = new Map(contracts.map(c => [key(c.CustomerId, c.CardContractNumber), c]));
  const matched = new Set<number>();
  const rows: CardPortfolioRow[] = imported.map(card => {
    const customer = byCif.get(card.Cif);
    const contract = card.ContractNumber && customer ? official.get(key(customer.Id, card.ContractNumber)) : undefined;
    if (contract) matched.add(contract.Id);
    return {
      id: `file-${card.CardId}`, cif: card.Cif, name: customer?.FullName ?? card.CustomerName,
      customerId: customer?.Id ?? null, contractNumber: card.ContractNumber,
      product: cardReportProductName(card.ProductPlan) || card.PlasticCode,
      status: card.Status, plasticCode: card.PlasticCode, limit: card.CreditLimit,
      policy: cardPolicyOf(card.PolicyCode)?.subject ?? card.PolicyCode, contract, imported: card,
    };
  });
  for (const contract of contracts) {
    if (matched.has(contract.Id)) continue;
    const customer = byId.get(contract.CustomerId) ?? contract.customer;
    rows.push({
      id: `contract-${contract.Id}`, cif: customer?.CifKh ?? '', name: customer?.FullName ?? contract.CardHolderName ?? '',
      customerId: contract.CustomerId, contractNumber: contract.CardContractNumber,
      product: contract.CardProducts ?? '', status: contract.IsClosed ? 'Đã đóng' : 'Đang mở', plasticCode: '',
      limit: contract.GrantedLimit ?? null, policy: cardPolicyOf(contract.PolicyCode ?? '')?.subject ?? contract.PolicyCode ?? '',
      contract,
    });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.id.localeCompare(b.id));
}
