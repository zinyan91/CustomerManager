import type { Collateral, CreditContract, Customer, MortgageContract } from '../types';
import { renewalError } from './hdtdRenewal';
import { allowedPurposes } from './loanProductRules';
import { addMonthsToDate } from './loanMath';
import { toIsoDate } from './utils';
import { parseCollateralIds } from './creditLimit';
import { foldSearch } from './textFold';

const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const date = (v: unknown) => toIsoDate(text(v)) || undefined;
const key = (v: string) => v.toUpperCase().replace(/Đ/g, 'D').replace(/\s/g, '');
const rows = (v: unknown): Record<string, unknown>[] => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];

export function parseLoanDocument(raw: Record<string, unknown>) {
  const number = text(raw.number);
  if (!number) throw new Error('Không đọc được số hợp đồng tín dụng.');
  const method = raw.method === 'limit' ? 'Hạn mức tín dụng' : raw.method === 'single' ? 'Cho vay từng lần' : undefined;
  if (!method) throw new Error('Chưa xác định được phương thức cho vay trên HĐTD.');
  const amount = Number(raw.amount);
  const months = Number(raw.loanMonths);
  const borrowers = rows(raw.borrowers).map(b => ({
    name: text(b.name), cif: text(b.cif), nationalId: text(b.nationalId).replace(/\s/g, ''),
  }));
  return {
    number, method, borrowers,
    amount: Number.isSafeInteger(amount) && amount > 0 ? amount : undefined,
    purpose: allowedPurposes(method).find(p => p.value === raw.purpose)?.value,
    signed: date(raw.signed), effective: date(raw.effective), expires: date(raw.expires),
    drawUntil: date(raw.drawUntil),
    months: Number.isInteger(months) && months > 0 && months <= 360 ? months : undefined,
    mortgages: rows(raw.mortgages).map(m => ({ number: text(m.number), signed: date(m.signed) })).filter(m => m.number),
    assetCodes: Array.isArray(raw.assetCodes) ? raw.assetCodes.map(text).filter(Boolean) : [],
  };
}

export type LoanDocument = ReturnType<typeof parseLoanDocument>;
export interface ContractDraft { customerId: number; document: LoanDocument }

function findContract(doc: LoanDocument, contracts: CreditContract[]) {
  const matches = contracts.filter(c => key(c.HdtdNumber) === key(doc.number));
  if (matches.length > 1) throw new Error('Có nhiều HĐTD trùng số. Kiểm tra danh sách hợp đồng.');
  return matches[0] as CreditContract | undefined;
}

export function contractCandidates(doc: LoanDocument, customers: Customer[], contracts: CreditContract[]) {
  const found = new Set<Customer>();
  for (const b of doc.borrowers) {
    const id = /^(\d{9}|\d{12})$/.test(b.nationalId) ? b.nationalId : '';
    const byCif = b.cif ? customers.filter(c => c.CifKh?.trim() === b.cif) : [];
    const byId = id ? customers.filter(c => c.NationalId?.replace(/\s/g, '') === id) : [];
    const matches = byCif.length ? byCif : byId;
    if (byCif.length && byId.length && !byId.includes(byCif[0])) {
      throw new Error('CIF và CCCD của bên vay thuộc hai khách hàng khác nhau.');
    }
    const c = matches[0];
    if (matches.length > 1 || (c && ((id && c.NationalId && c.NationalId.replace(/\s/g, '') !== id) ||
        (b.cif && c.CifKh && c.CifKh.trim() !== b.cif)))) {
      throw new Error('CIF hoặc CCCD trùng hay không khớp với hồ sơ khách hàng.');
    }
    if (c) found.add(c);
  }
  const sameNumber = contracts.filter(c => key(c.HdtdNumber) === key(doc.number));
  if (!sameNumber.length) return [...found];
  const owners = [...found].filter(c => sameNumber.some(row => row.CustomerId === c.Id));
  if (!found.size && sameNumber.length === 1) {
    const owner = customers.find(c => c.Id === sameNumber[0].CustomerId);
    if (owner?.CifKh?.trim() && !owner.NationalId?.trim()) {
      const named = doc.borrowers.filter(b => foldSearch(b.name) && foldSearch(b.name) === foldSearch(owner.FullName));
      if (named.length === 1 && !named[0].cif && /^(\d{9}|\d{12})$/.test(named[0].nationalId)) return [owner];
    }
  }
  if (!owners.length) throw new Error('Số HĐTD đã có nhưng người vay không khớp với khách hàng trên hệ thống.');
  return owners;
}

export function contractReview(doc: LoanDocument, customerId: number, contracts: CreditContract[], mortgages: MortgageContract[], assets: Collateral[]) {
  const existing = findContract(doc, contracts.filter(row => row.CustomerId === customerId));
  if (!existing && contracts.some(row => key(row.HdtdNumber) === key(doc.number))) throw new Error('HĐTD thuộc khách hàng khác.');
  if (existing?.IsClosed) throw new Error('HĐTD đã tất toán.');
  const warnings: string[] = [];
  const fields: Partial<CreditContract> = { HdtdNumber: existing?.HdtdNumber ?? doc.number, LoanMethod: doc.method };
  if (doc.amount) fields.ContractAmount = doc.amount;
  if (doc.purpose) fields.LoanPurpose = doc.purpose;
  if (existing?.ContractAmount && doc.amount && existing.ContractAmount !== doc.amount) {
    warnings.push('Số tiền trên tệp khác số tiền đã lưu.');
  }
  if (doc.effective) fields.ContractStartDate = doc.effective;
  const start = doc.effective ?? doc.signed;
  if (doc.drawUntil && start && doc.drawUntil < start) warnings.push('Hạn giải ngân trước ngày ký hoặc ngày hiệu lực. Kiểm tra Điều 5.');
  if (doc.expires && start && doc.expires > start) fields.ContractEndDate = doc.expires;
  if (doc.method === 'Cho vay từng lần') {
    if (doc.months) fields.LoanTenorMonths = doc.months;
  } else if (doc.effective && (fields.ContractEndDate || doc.drawUntil)) {
    const end = fields.ContractEndDate || doc.drawUntil!;
    const months = (Number(end.slice(0, 4)) - Number(doc.effective.slice(0, 4))) * 12 +
      Number(end.slice(5, 7)) - Number(doc.effective.slice(5, 7));
    if (months > 0 && addMonthsToDate(doc.effective, months) === end && (fields.ContractEndDate || [12, 24].includes(months))) {
      fields.LoanTenorMonths = months;
      if (!fields.ContractEndDate) warnings.push('Kỳ hạn đề xuất theo thời gian được rút vốn. Kiểm tra ngày hết hiệu lực.');
    }
  }
  const usable = assets.filter(a => a.CustomerId === customerId && !a.MovedToSavingsBookId);
  const ids = new Set<number>();
  let conflict = false;
  for (const ref of doc.mortgages) {
    const matches = mortgages.filter(m => m.CustomerId === customerId && key(m.MortgageNumber) === key(ref.number));
    const m = matches[0];
    if (matches.length !== 1 || m.IsReleased || (ref.signed && date(m.SignedDate) !== ref.signed) ||
        !m.CollateralIds.length || m.CollateralIds.some(id => !usable.some(a => a.Id === id))) {
      conflict = true;
      warnings.push('Chưa xác nhận được HĐTC ' + ref.number + ' và tài sản đang bảo đảm.');
      continue;
    }
    for (const id of m.CollateralIds) ids.add(id);
  }
  for (const code of doc.assetCodes) {
    const matches = usable.filter(a => a.AssetCode && key(a.AssetCode) === key(code));
    if (matches.length !== 1 || (doc.mortgages.length && !ids.has(matches[0].Id))) {
      conflict = true;
      warnings.push('Mã TSBĐ chưa khớp: ' + code);
    } else ids.add(matches[0].Id);
  }
  if (existing && mortgages.some(m => m.CustomerId === customerId && !m.IsReleased &&
      m.CreditContractIds.includes(existing.Id) && !doc.mortgages.some(ref => key(ref.number) === key(m.MortgageNumber)))) {
    conflict = true;
    warnings.push('HĐTC đã liên kết khác với hồ sơ vừa đọc.');
  }
  const old = existing ? parseCollateralIds(existing) : [];
  if (existing && ids.size && (existing.IsUnsecured || (old.length && (old.length !== ids.size || old.some(id => !ids.has(id)))))) {
    conflict = true;
    warnings.push('TSBĐ khác hồ sơ hiện có. Đã giữ lựa chọn cũ.');
  }
  if (!ids.size && !old.length && !existing?.IsUnsecured && !conflict) warnings.push('Chưa xác định được TSBĐ từ hợp đồng.');
  const selected = conflict || old.length ? old : [...ids];
  return { existing, fields, selected, warnings, conflict };
}

export type ContractCheck = ReturnType<typeof contractReview>;

export function reviewedContract(before: ContractCheck, current: ContractCheck, customerId: number,
  contracts: CreditContract[], amount: number, months: number): Partial<CreditContract> {
  if (JSON.stringify(before) !== JSON.stringify(current)) {
    throw new Error('Hồ sơ đã thay đổi. Tra lại trước khi lưu.');
  }
  const { existing, selected, fields, conflict } = current;
  if (conflict || (!selected.length && !existing?.IsUnsecured)) throw new Error('Cần đối chiếu lại TSBĐ.');
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isInteger(months) || months < 1 || months > 360) {
    throw new Error('Kiểm tra số tiền và kỳ hạn HĐTD.');
  }
  const start = fields.ContractStartDate ?? existing?.ContractStartDate;
  const end = fields.ContractEndDate ?? existing?.ContractEndDate;
  if (start && end && end <= start) throw new Error('Ngày hết hiệu lực phải sau ngày hiệu lực.');
  const problem = renewalError(contracts.filter(c => c.CustomerId === customerId), existing?.Id, start, existing?.RenewsCreditContractId);
  if (problem) throw new Error(problem);
  return { ...fields, Id: existing?.Id, CustomerId: customerId, ContractAmount: amount, LoanTenorMonths: months,
    IsUnsecured: !!existing?.IsUnsecured, CollateralIds: selected.length ? selected.join(',') : null };
}
