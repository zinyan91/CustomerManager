import { describe, it, expect } from 'vitest';
import type { LoanContract, RepaymentSchedule } from '../../types';
import { planKunnSave, regenerateKunnRows } from '../kunnSavePlan';

const makeContract = (over: Partial<LoanContract> = {}): LoanContract => ({
  Id: 50,
  CustomerId: 1,
  ContractNumber: 'HD01/GNN-01',
  ContractType: 1,
  LoanMethod: 'Cho vay từng lần',
  LoanAmount: 120_000_000,
  CurrentBalance: 120_000_000,
  DisbursementDate: '2026-01-01',
  RepaymentStartDate: '2026-02-01',
  KunnDueDate: '2026-04-01',
  KunnTenor: '3 tháng',
  LoanTenorMonths: 3,
  InterestRate: 0.1,
  PrincipalRepaymentMethod: 'Trả đều hàng tháng',
  DebtGroup: 1,
  IsSettled: false,
  ...over,
});

const makeSchedule = (period: number, dueDate: string, principal: number, isPaid = false): RepaymentSchedule => ({
  Id: period,
  ContractId: 50,
  PeriodNumber: period,
  DueDate: dueDate,
  PrincipalAmount: principal,
  InterestAmount: 1_000_000,
  TotalAmount: principal + 1_000_000,
  IsPaid: isPaid,
  ActualPaidPrincipal: isPaid ? principal : 0,
  ActualPaidInterest: isPaid ? 1_000_000 : 0,
});

describe('planKunnSave & regenerateKunnRows — không tự hạ DebtGroup', () => {
  it('tạo KUNN mới chọn nhóm nợ 3 thì giữ nguyên nhóm 3 dù lịch chưa quá hạn', () => {
    const payload = makeContract({ Id: undefined as unknown as number, DebtGroup: 3 });
    const plan = planKunnSave(payload, null, [], [], false, '2026-01-15');
    expect(plan.contract.DebtGroup).toBe(3);
  });

  it('điều chỉnh ngày trả gốc sau khi đã thu không hạ DebtGroup đã nâng thủ công', () => {
    const previous = makeContract({ DebtGroup: 3 });
    const before: RepaymentSchedule[] = [
      makeSchedule(1, '2026-02-01', 40_000_000, true),
      makeSchedule(2, '2026-03-01', 40_000_000, false),
      makeSchedule(3, '2026-04-01', 40_000_000, false),
    ];
    const payload: Partial<LoanContract> = {
      ...previous,
      PrincipalRepaymentStartDate: '2026-03-01',
    };

    const plan = planKunnSave(payload, previous, before, [], false, '2026-02-10');
    expect(plan.changes.length).toBeGreaterThan(0);
    expect(plan.contract.DebtGroup).toBe(3);
  });

  it('tái sinh lịch KUNN (regenerateKunnRows) không hạ DebtGroup đã lưu của hợp đồng', () => {
    const existing = makeContract({ DebtGroup: 4 });
    const before: RepaymentSchedule[] = [
      makeSchedule(1, '2026-02-01', 40_000_000, false),
      makeSchedule(2, '2026-03-01', 40_000_000, false),
      makeSchedule(3, '2026-04-01', 40_000_000, false),
    ];

    const plan = regenerateKunnRows(
      { previous: existing, contract: { Id: existing.Id }, before, changes: [], remove: [] },
      existing,
      '2026-01-15',
    );
    expect(plan.contract.DebtGroup).toBe(4);
  });

  it('vẫn nâng DebtGroup lên khi lịch trả nợ quá hạn vượt nhóm đã lưu', () => {
    const existing = makeContract({ DebtGroup: 2 });
    const before: RepaymentSchedule[] = [
      makeSchedule(1, '2026-02-01', 40_000_000, false),
      makeSchedule(2, '2026-03-01', 40_000_000, false),
      makeSchedule(3, '2026-04-01', 40_000_000, false),
    ];

    const plan = regenerateKunnRows(
      { previous: existing, contract: { Id: existing.Id }, before, changes: [], remove: [] },
      existing,
      '2026-05-20',
    );
    expect(plan.contract.DebtGroup).toBe(3);
  });

  it('kiểm bất biến Σgốc === LoanAmount cả khi previous tồn tại và lịch được tái sinh', () => {
    const existing = makeContract({ LoanAmount: 120_000_000 });
    const before: RepaymentSchedule[] = [
      makeSchedule(1, '2026-02-01', 10_000_000, true),
      makeSchedule(2, '2026-03-01', 40_000_000, false),
      makeSchedule(3, '2026-04-01', 40_000_000, false),
    ];

    expect(() => regenerateKunnRows(
      { previous: existing, contract: { Id: existing.Id, LoanAmount: 120_000_000 }, before, changes: [], remove: [] },
      existing,
      '2026-02-15',
    )).toThrow('Tổng gốc các kỳ không khớp số tiền giải ngân.');
  });
});
