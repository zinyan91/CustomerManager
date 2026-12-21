import type { ApprovalExtension, CreditContract } from '../types';
import { toIsoDate } from './utils';

type Approval = Pick<CreditContract, 'InitialApprovalEndDate' | 'ApprovalExtensions'>;

export function approvalEnd(contract: Approval, asOf?: string) {
  let end = contract.InitialApprovalEndDate || null;
  for (const entry of contract.ApprovalExtensions ?? []) {
    if (asOf && entry.reviewedOn > asOf) break;
    end = entry.until;
  }
  return end;
}

export function approvalState(contract: CreditContract, today: string, renewed: boolean) {
  const until = approvalEnd(contract, today);
  const { ContractStartDate: start, ContractEndDate: end } = contract;
  const active = !contract.IsClosed && !renewed && !!start && !!end && start <= today && today <= end;
  return {
    until,
    expired: active && !!until && until < today,
    canExtend: active && (!until || until < end),
  };
}

export function approvalError(contract: Partial<CreditContract>) {
  const initial = contract.InitialApprovalEndDate;
  if (!initial && !contract.ApprovalExtensions?.length) return null;
  const start = toIsoDate(contract.ContractStartDate);
  const end = toIsoDate(contract.ContractEndDate);
  if (!start || !end) return 'Nhập ngày bắt đầu và ngày hết hiệu lực HĐTD.';
  if (!initial || !toIsoDate(initial) || initial < start || initial > end)
    return 'Hạn phê duyệt ban đầu phải nằm trong thời hạn HĐTD.';
  if ((approvalEnd(contract) ?? '') > end)
    return 'Ngày hết hiệu lực HĐTD phải từ ngày hết hạn phê duyệt gần nhất trở đi.';
  return null;
}

export function extensionError(contract: CreditContract, entry: ApprovalExtension, today: string, renewed = false) {
  if (contract.IsClosed || renewed) return 'HĐTD đã tất toán hoặc đã tái tục.';
  const error = approvalError(contract);
  if (error) return error;
  const current = approvalEnd(contract);
  if (!current) return 'Nhập hạn phê duyệt ban đầu.';
  if (!contract.ContractEndDate || today > contract.ContractEndDate) return 'HĐTD đã hết hiệu lực.';
  const history = contract.ApprovalExtensions ?? [];
  const earliest = history[history.length - 1]?.reviewedOn ?? contract.ContractStartDate;
  if (!toIsoDate(entry.reviewedOn) || entry.reviewedOn > today || (earliest && entry.reviewedOn < earliest))
    return 'Ngày tái đánh giá phải từ ngày hiệu lực hoặc lần đánh giá gần nhất đến hôm nay.';
  if (!toIsoDate(entry.until) || entry.until <= current || entry.until < entry.reviewedOn)
    return 'Hạn mới phải sau hạn phê duyệt hiện tại và không trước ngày tái đánh giá.';
  if (entry.until > contract.ContractEndDate) return 'Hạn mới không được vượt ngày hết hiệu lực HĐTD.';
  if (entry.kind === 'amendment' && !entry.documentNo.trim()) return 'Nhập số văn bản sửa đổi, bổ sung.';
  return null;
}
