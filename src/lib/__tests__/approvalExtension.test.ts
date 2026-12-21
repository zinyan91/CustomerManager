import { describe, expect, it } from 'vitest';
import type { ApprovalExtension, CreditContract } from '../../types';
import { approvalEnd, approvalError, approvalState, extensionError } from '../approvalExtension';
import { checkKunnAgainstContract, summarizeCreditContracts } from '../creditContract';

const contract: CreditContract = {
  Id: 1, CustomerId: 1, HdtdNumber: 'HD01', ContractStartDate: '2025-01-01', ContractEndDate: '2026-12-31',
  LoanTenorMonths: 24, ContractAmount: 500, InitialApprovalEndDate: '2025-12-31',
};
const extension: ApprovalExtension = { kind: 'existing', reviewedOn: '2026-01-05', until: '2026-12-31', documentNo: '' };
const today = '2026-01-05';

describe('gia hạn sau tái đánh giá', () => {
  it('hết 12 tháng chỉ cảnh báo, giữ nguyên hạn mức và cho giải ngân', () => {
    const [summary] = summarizeCreditContracts([contract], [], { today });
    expect(approvalState(contract, today, false)).toMatchObject({ expired: true, canExtend: true });
    expect(approvalState(contract, today, true).canExtend).toBe(false);
    expect(approvalState(contract, '2027-01-01', false).canExtend).toBe(false);
    expect(summary).toMatchObject({ canDisburse: true, available: 500, expired: false, renewedBy: null });
    expect(checkKunnAgainstContract({ DisbursementDate: today }, contract)).toMatchObject([
      { level: 'warn', field: 'DisbursementDate', message: expect.stringContaining('phê duyệt') },
    ]);
    expect(checkKunnAgainstContract({ DisbursementDate: '2025-12-31' }, contract)).toEqual([]);
  });

  it.each(['existing', 'amendment'] as const)('giữ hợp đồng gốc với hình thức %s', kind => {
    const entry = { ...extension, kind, documentNo: kind === 'amendment' ? 'SĐ-01' : '' };
    expect(extensionError(contract, entry, today)).toBeNull();
    const updated = { ...contract, ApprovalExtensions: [entry] };
    expect(approvalState(updated, today, false).canExtend).toBe(false);
    expect(approvalEnd(updated)).toBe(contract.ContractEndDate);
    expect(checkKunnAgainstContract({ DisbursementDate: today }, updated)).toEqual([]);
    expect(checkKunnAgainstContract({ DisbursementDate: '2026-01-02' }, updated)).toHaveLength(1);
    expect(extensionError(updated, entry, today)).toBeTruthy();
  });

  it('không cho vượt hạn gốc, thiếu số sửa đổi, lùi hạn, gia hạn hợp đồng đã đóng hoặc đã tái tục', () => {
    expect(approvalError({ ...contract, InitialApprovalEndDate: '2027-01-01' })).toBeTruthy();
    expect(extensionError(contract, { ...extension, until: '2027-01-01' }, today)).toBeTruthy();
    expect(extensionError(contract, { ...extension, kind: 'amendment' }, today)).toBeTruthy();
    expect(extensionError(contract, { ...extension, until: '2025-12-31' }, today)).toBeTruthy();
    expect(extensionError({ ...contract, IsClosed: true }, extension, today)).toBeTruthy();
    expect(extensionError(contract, extension, today, true)).toBeTruthy();
    expect(approvalEnd({})).toBeNull();
  });
});
