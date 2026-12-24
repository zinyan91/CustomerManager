import { emptyCommon, type DossierCommon } from '../dossier';
import { formatMoneyInput, parseMoneyInput, fmtDate } from '../utils';
import { stagesWithDisbursement } from '../documents/paymentStages';
import type { Customer } from '../../types';
import type { DisbursementPayee } from '../disbursementDb';

export const sections = ['Thông tin chung', 'Hàng hóa', 'Thanh toán', 'Chứng từ'];
export const bases = ['sale_contract', 'bang_ke'];
export const documentsFor = (types: string[], commitment: boolean) => [
  ...(types.includes('sale_contract') ? ['sale_contract', 'payment_request_sale'] : []),
  ...(types.includes('bang_ke') ? ['bang_ke', 'payment_request_bang_ke'] : []),
  ...(commitment ? ['cam_ket'] : []),
];
export type Data = {
  common: DossierCommon;
  selected: string[];
  part: number;
  customerId?: number;
  payeeId?: string;
  dates: Record<string, string>;
};
export type Draft = { id: string; revision: number; updated_at: string; payload: Data };
export type Patch = (patch: Partial<DossierCommon>, extra?: Partial<Omit<Data, 'common'>>) => void;
export function createDraft(types: string[], commitment: boolean): Draft {
  return {
    id: crypto.randomUUID(),
    revision: 0,
    updated_at: '',
    payload: { common: emptyCommon(), part: 0, selected: documentsFor(types, commitment), dates: {} },
  };
}
export function copyDraft(row: Draft): Draft {
  return { ...createDraft([], false), payload: { ...structuredClone(row.payload), part: 0 } };
}
export const money = (n: number) => formatMoneyInput(String(Math.round(n)));
export const stageTotal = (common: DossierCommon) =>
  common.stages.reduce((a, s) => a + parseMoneyInput(s.amount), 0);
export function patchDraft(
  data: Data,
  patch: Partial<DossierCommon>,
  extra: Partial<Omit<Data, 'common'>> = {},
): Data {
  const common = { ...data.common, ...patch };
  const dates = patch.stages
    ? Object.fromEntries(patch.stages.map((s) => [s.id, data.dates[s.id] ?? '']))
    : data.dates;
  if (patch.items) common.totalAmount = money(common.items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  if (patch.partyB) common.bank = { ...common.bank, owner: patch.partyB.name };
  if (patch.items || patch.disbursementAmount !== undefined || patch.stages) {
    if (
      patch.disbursementAmount !== undefined &&
      !parseMoneyInput(patch.disbursementAmount) &&
      parseMoneyInput(data.common.disbursementAmount ?? '') > 0
    ) {
      common.stages = common.stages.map((s, i) => ({
        ...s,
        amount: i === 0 ? common.totalAmount : common.stages.length === 2 ? '0' : s.amount,
      }));
    } else
      common.stages = stagesWithDisbursement(
        common.stages,
        common.totalAmount,
        common.disbursementAmount ?? '',
        () => crypto.randomUUID(),
      );
  }
  return { ...data, dates, ...extra, common };
}
export function buyer(c?: Customer) {
  return {
    ...emptyCommon().partyA,
    gender: c?.Gender ?? undefined,
    name: c?.FullName ?? '',
    cif: c?.CifKh ?? '',
    cccd: c?.NationalId ?? '',
    address: c?.Address ?? '',
    cccdPlace: c?.IdCardIssuePlace ?? '',
    cccdDate: c?.IdCardIssueDate ? fmtDate(c.IdCardIssueDate) : '',
  };
}
export function seller(p?: DisbursementPayee) {
  return {
    partyB: {
      ...emptyCommon().partyB,
      name: p?.FullName ?? '',
      cccd: p?.NationalId ?? '',
      cccdPlace: p?.IdCardIssuePlace ?? '',
      cccdDate: p?.IdCardIssueDate ? fmtDate(p.IdCardIssueDate) : '',
    },
    bank: {
      owner: p?.FullName ?? '',
      accNo: p?.AccountNumber ?? '',
      name: p?.BankName ?? '',
      branch: p?.BankBranch ?? '',
    },
  };
}
