import { describe, it, expect } from 'vitest';
import { scheduleRowsForContract, reconcileScheduleRows } from '../scheduleSync';
import { redateKunnScheduleAfterCollection, reschedulePrincipalPlanAfterCollection, repriceUnpaidInterestAfterPrincipalEdit } from '../kunnScheduleEdit';
import { paidPrincipalOf } from '../loanMath';
import { periodObligation } from '../scheduleView';
import type { LoanContract, RepaymentSchedule } from '../../types';

const daCo = (over: Partial<RepaymentSchedule> & { Id: number; PeriodNumber: number }): RepaymentSchedule => ({
  ContractId: 1014,
  DueDate: '2026-04-15',
  PrincipalAmount: 1_000_000,
  InterestAmount: 50_000,
  TotalAmount: 1_050_000,
  IsPaid: false,
  ...over,
});

describe('đổi ngày trả gốc riêng sau khi đã thu', () => {
  const contract = {
    Id: 1014, LoanAmount: 30_000_000, MonthlyPrincipalAmount: 10_000_000,
    DisbursementDate: '2024-07-30', RepaymentStartDate: '2024-07-31', KunnDueDate: '2024-09-30',
    KunnTenor: '3 tháng', PrincipalRepaymentMethod: 'Trả đều hàng tháng',
  } as LoanContract;
  const amended = { ...contract, PrincipalRepaymentStartDate: '2024-08-31' };
  const schedule = ['2024-07-31', '2024-08-31', '2024-09-30'].map((date, index) => daCo({
    Id: index + 1, PeriodNumber: index + 1, DueDate: date, PrincipalAmount: 10_000_000,
    TotalAmount: 10_050_000,
  }));

  it('sửa kỳ đầu đã thu, giữ gốc thực thu và tổng gốc dự kiến', () => {
    const first = { ...schedule[0], IsPaid: true, PaymentDate: '2024-07-31', ActualPaidPrincipal: 10_000_000, ActualPaidInterest: 50_000 };
    const rows = reschedulePrincipalPlanAfterCollection([first, ...schedule.slice(1)], contract, amended)!;
    expect(rows[0]).toEqual({ ...first, PrincipalAmount: 0, TotalAmount: 50_000 });
    expect(periodObligation(rows[0], amended).principal).toEqual({ due: 0, paid: 10_000_000, unpaid: 0 });
    expect(rows[1]).toBe(schedule[1]);
    expect(rows[2]).toMatchObject({ DueDate: '2024-09-30', PrincipalAmount: 20_000_000 });
    expect(rows.reduce((sum, row) => sum + row.PrincipalAmount, 0)).toBe(contract.LoanAmount);
    expect(reschedulePrincipalPlanAfterCollection(rows, amended, amended)).toBeNull();
  });

  it('lưu lại nghĩa vụ cũ đã thu theo cờ khi dữ liệu chưa có số thực thu chi tiết', () => {
    const first = { ...schedule[0], IsPaid: true, PaymentDate: '2024-07-31' };
    const rows = reschedulePrincipalPlanAfterCollection([first, ...schedule.slice(1)], amended, amended)!;
    expect(rows[0]).toMatchObject({ PrincipalAmount: 0, ActualPaidPrincipal: 10_000_000, ActualPaidInterest: 50_000 });
    expect(paidPrincipalOf(rows[0])).toBe(paidPrincipalOf(first));
  });

  it('đưa ngày trả gốc trở lại kỳ đầu mà lịch sử chỉ thu lãi vẫn có gốc thực thu bằng 0', () => {
    const first = { ...schedule[0], PrincipalAmount: 0, TotalAmount: 50_000, IsPaid: true, ActualPaidInterest: 50_000 };
    const final = { ...schedule[2], PrincipalAmount: 20_000_000, TotalAmount: 20_050_000 };
    const rows = reschedulePrincipalPlanAfterCollection([first, schedule[1], final], amended, contract)!;
    expect(rows[0]).toMatchObject({ PrincipalAmount: 10_000_000, TotalAmount: 10_050_000, ActualPaidInterest: 50_000 });
    expect(paidPrincipalOf(rows[0])).toBe(0);
    expect(rows[2].PrincipalAmount).toBe(10_000_000);
  });

  it.each([false, true])('sửa gốc phải trả lên 13.900.000 ở kỳ đã thu, có ngày trả gốc riêng: %s', explicitStart => {
    const old = {
      ...contract, LoanAmount: 41_670_000, MonthlyPrincipalAmount: 13_890_000,
      PrincipalRepaymentStartDate: explicitStart ? '2024-07-31' : null,
    };
    const original = schedule.map(row => ({ ...row, PrincipalAmount: 13_890_000, TotalAmount: 13_940_000 }));
    original[0] = { ...original[0], IsPaid: true, PaymentDate: '2024-07-31', ActualPaidPrincipal: 13_890_000, ActualPaidInterest: 50_000 };
    original[1] = { ...original[1], IsPaid: true, PaymentDate: '2024-08-31' };
    const next = { ...old, MonthlyPrincipalAmount: 13_900_000 };
    const rows = reschedulePrincipalPlanAfterCollection(original, old, next)!;

    expect(rows.map(row => row.PrincipalAmount)).toEqual([13_900_000, 13_900_000, 13_870_000]);
    expect(rows.reduce((sum, row) => sum + row.PrincipalAmount, 0)).toBe(old.LoanAmount);
    expect(rows[0]).toEqual({ ...original[0], PrincipalAmount: 13_900_000, TotalAmount: 13_950_000 });
    expect(paidPrincipalOf(rows[1])).toBe(13_890_000);
    expect(periodObligation(rows[0], next).principal).toEqual({ due: 13_900_000, paid: 13_890_000, unpaid: 10_000 });
  });
});

describe('scheduleRowsForContract', () => {
  it('không bao giờ tự đặt Id — khoá chính do cơ sở dữ liệu cấp', () => {
    const rows = scheduleRowsForContract(
      [{ PeriodNumber: 1, DueDate: '2026-04-15' }, { PeriodNumber: 2, DueDate: '2026-05-15' }],
      1014
    );
    rows.forEach(r => expect('Id' in r).toBe(false));
  });

  it('gắn đúng mã hợp đồng và đánh số kỳ khi thiếu', () => {
    const rows = scheduleRowsForContract([{ DueDate: '2026-04-15' }, { DueDate: '2026-05-15' }], 77);
    expect(rows.map(r => r.ContractId)).toEqual([77, 77]);
    expect(rows.map(r => r.PeriodNumber)).toEqual([1, 2]);
  });

  it('giữ số 0 hợp lệ, không nuốt thành giá trị khác', () => {
    const rows = scheduleRowsForContract(
      [{ PeriodNumber: 1, DueDate: '2026-04-15', PrincipalAmount: 0, InterestAmount: 0 }],
      1
    );
    expect(rows[0].PrincipalAmount).toBe(0);
    expect(rows[0].InterestAmount).toBe(0);
  });
});

describe('reconcileScheduleRows', () => {
  it('kỳ hạn dài ra: giữ kỳ cũ, chỉ thêm kỳ mới', () => {
    const existing = [1, 2, 3, 4, 5].map(n => daCo({ Id: 270 + n, PeriodNumber: n }));
    const generated = scheduleRowsForContract(
      [1, 2, 3, 4, 5, 6].map(n => ({ PeriodNumber: n, DueDate: `2026-0${n + 3}-15` })),
      1014
    );

    const r = reconcileScheduleRows(existing, generated);

    expect(r.toUpsert.filter(x => x.Id).length).toBe(5);
    expect(r.toUpsert.filter(x => !x.Id).length).toBe(1);
    expect(r.toDeleteIds).toEqual([]);
    expect(r.blockedPaidPeriods).toEqual([]);
  });

  it('không xoá dấu đã thu của kỳ cũ khi tính lại', () => {
    const existing = [
      daCo({ Id: 272, PeriodNumber: 1, IsPaid: true, PaymentDate: '2026-04-15', ActualPaidPrincipal: 1_000_000, Note: 'thu tiền mặt' }),
      daCo({ Id: 273, PeriodNumber: 2 }),
    ];
    const generated = scheduleRowsForContract(
      [{ PeriodNumber: 1, DueDate: '2026-04-20', PrincipalAmount: 900_000 },
       { PeriodNumber: 2, DueDate: '2026-05-20', PrincipalAmount: 900_000 }],
      1014
    );

    const ky1 = reconcileScheduleRows(existing, generated).toUpsert.find(x => x.PeriodNumber === 1)!;

    expect(ky1.Id).toBe(272);
    expect(ky1.IsPaid).toBe(true);
    expect(ky1.PaymentDate).toBe('2026-04-15');
    expect(ky1.ActualPaidPrincipal).toBe(1_000_000);
    expect(ky1.Note).toBe('thu tiền mặt');
    expect(ky1.InterestAmount).toBe(50_000);
    expect(ky1.TotalAmount).toBe(950_000);
    expect(ky1.PrincipalAmount).toBe(900_000);
    expect(ky1.DueDate).toBe('2026-04-20');
  });

  it('kỳ hạn ngắn lại: xoá kỳ dư chưa thu', () => {
    const existing = [1, 2, 3, 4, 5, 6].map(n => daCo({ Id: 270 + n, PeriodNumber: n }));
    const generated = scheduleRowsForContract(
      [1, 2, 3, 4, 5].map(n => ({ PeriodNumber: n, DueDate: '2026-04-15' })),
      1014
    );

    const r = reconcileScheduleRows(existing, generated);

    expect(r.toDeleteIds).toEqual([276]);
    expect(r.blockedPaidPeriods).toEqual([]);
  });

  it('kỳ dư mà ĐÃ THU thì chặn, không xoá lịch sử tiền', () => {
    const existing = [1, 2, 3, 4, 5, 6].map(n =>
      daCo({ Id: 270 + n, PeriodNumber: n, IsPaid: n === 6 })
    );
    const generated = scheduleRowsForContract(
      [1, 2, 3, 4, 5].map(n => ({ PeriodNumber: n, DueDate: '2026-04-15' })),
      1014
    );

    const r = reconcileScheduleRows(existing, generated);

    expect(r.blockedPaidPeriods).toEqual([6]);
    expect(r.toDeleteIds).toEqual([]);
  });

  it('hợp đồng chưa có lịch thì mọi kỳ đều là thêm mới, không dòng nào mang Id', () => {
    const generated = scheduleRowsForContract(
      [1, 2, 3].map(n => ({ PeriodNumber: n, DueDate: '2026-04-15' })),
      1014
    );

    const r = reconcileScheduleRows([], generated);

    expect(r.toUpsert.length).toBe(3);
    expect(r.toUpsert.every(x => !('Id' in x))).toBe(true);
    expect(r.toDeleteIds).toEqual([]);
  });

  it('trùng số kỳ mà chỉ một bản có dấu đã thu: giữ bản đó, xoá bản rỗng', () => {
    const existing = [
      daCo({ Id: 273, PeriodNumber: 2, IsPaid: true, PaymentDate: '2026-05-15' }),
      daCo({ Id: 2, PeriodNumber: 2 }),
    ];
    const generated = scheduleRowsForContract([{ PeriodNumber: 2, DueDate: '2026-05-15' }], 1014);

    const r = reconcileScheduleRows(existing, generated);

    expect(r.toUpsert.map(x => x.Id)).toEqual([273]);
    expect(r.toDeleteIds).toEqual([2]);
    expect(r.ambiguousPeriods).toEqual([]);
  });

  it('trùng số kỳ mà cả hai đều có dấu đã thu: chặn, không đoán bản nào đúng', () => {
    const existing = [
      daCo({ Id: 272, PeriodNumber: 1, IsPaid: true }),
      daCo({ Id: 1, PeriodNumber: 1, IsPaid: true }),
    ];
    const generated = scheduleRowsForContract([{ PeriodNumber: 1, DueDate: '2026-04-15' }], 1014);

    const r = reconcileScheduleRows(existing, generated);

    expect(r.ambiguousPeriods).toEqual([1]);
    expect(r.toDeleteIds).toEqual([]);
  });

  it('trùng số kỳ mà không bản nào có dấu đã thu: chặn luôn, để người quyết', () => {
    const existing = [
      daCo({ Id: 274, PeriodNumber: 3 }),
      daCo({ Id: 3, PeriodNumber: 3 }),
    ];
    const generated = scheduleRowsForContract([{ PeriodNumber: 3, DueDate: '2026-06-15' }], 1014);

    const r = reconcileScheduleRows(existing, generated);

    expect(r.ambiguousPeriods).toEqual([3]);
    expect(r.toDeleteIds).toEqual([]);
  });
});

describe('đổi ngày trả nợ sau khi đã thu', () => {
  const old = {
    Id: 1014, LoanAmount: 120_000_000, DisbursementDate: '2024-07-30',
    RepaymentStartDate: '2024-07-31', KunnDueDate: '2024-09-30',
    KunnTenor: '3 tháng', PrincipalRepaymentMethod: 'Gốc trả cuối kỳ', InterestRate: 0.073,
  } as LoanContract;
  const changed = { ...old, RepaymentStartDate: '2024-08-15' };
  const historical = daCo({
    Id: 301, PeriodNumber: 1, DueDate: '2024-07-31', PrincipalAmount: 0,
    InterestAmount: 24_000, TotalAmount: 24_000, IsPaid: true,
    PaymentDate: '2024-07-31', ActualPaidPrincipal: 0, ActualPaidInterest: 24_000,
  });
  const schedule = [
    historical,
    daCo({ Id: 302, PeriodNumber: 2, DueDate: '2024-08-31', PrincipalAmount: 0, InterestAmount: 744_000 }),
    daCo({ Id: 303, PeriodNumber: 3, DueDate: '2024-09-30', PrincipalAmount: 120_000_000, InterestAmount: 720_000 }),
  ];

  it('giữ kỳ chỉ thu lãi một ngày và tính kỳ sau từ mốc đã thu', () => {
    const result = redateKunnScheduleAfterCollection(schedule, old, changed)!;
    expect(result[0]).toEqual(historical);
    expect(result.map(row => row.DueDate)).toEqual(['2024-07-31', '2024-08-15', '2024-09-30']);
    expect(result.slice(1).map(row => row.InterestAmount)).toEqual([360_000, 1_104_000]);
    expect(result.reduce((sum, row) => sum + row.PrincipalAmount, 0)).toBe(old.LoanAmount);
  });

  it('giữ kỳ thu một phần và chỉ đổi các kỳ phía sau', () => {
    const partial = { ...schedule[1], PaymentDate: '2024-08-31', ActualPaidInterest: 30_000 };
    const result = redateKunnScheduleAfterCollection([historical, partial, schedule[2]], old, changed)!;
    expect(result[1]).toEqual(partial);
    expect(result[2]).toBe(schedule[2]);
    expect(result.reduce((sum, row) => sum + row.PrincipalAmount, 0)).toBe(old.LoanAmount);
  });

  it('giữ ngày kỳ cuối đã lưu khi khác ngày đáo hạn trên KUNN', () => {
    const final = { ...schedule[2], DueDate: '2024-09-25' };
    const result = redateKunnScheduleAfterCollection([historical, schedule[1], final], old, changed)!;
    expect(result[2].DueDate).toBe(final.DueDate);
    expect(result[2].PrincipalAmount).toBe(final.PrincipalAmount);
  });

  it('để luồng lập lại lịch xử lý thay đổi số tiền vay', () => {
    expect(redateKunnScheduleAfterCollection(schedule, old, { ...changed, LoanAmount: 150_000_000 })).toBeNull();
  });
});

describe('repriceUnpaidInterestAfterPrincipalEdit (#7)', () => {
  const baseContract = {
    Id: 1014,
    LoanAmount: 30_000_000,
    MonthlyPrincipalAmount: 10_000_000,
    DisbursementDate: '2024-06-30',
    RepaymentStartDate: '2024-07-31',
    KunnDueDate: '2024-09-30',
    KunnTenor: '3 tháng',
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    InterestRate: 0.12,
  } as LoanContract;

  it('tính lại lãi các kỳ chưa thu sau khi đổi gốc và giữ nguyên kỳ đã thu', () => {
    const before = [
      daCo({ Id: 1, PeriodNumber: 1, DueDate: '2024-07-31', PrincipalAmount: 10_000_000, InterestAmount: 305_753, TotalAmount: 10_305_753, IsPaid: true, ActualPaidPrincipal: 10_000_000, ActualPaidInterest: 305_753 }),
      daCo({ Id: 2, PeriodNumber: 2, DueDate: '2024-08-31', PrincipalAmount: 10_000_000, InterestAmount: 203_836, TotalAmount: 10_203_836 }),
      daCo({ Id: 3, PeriodNumber: 3, DueDate: '2024-09-30', PrincipalAmount: 10_000_000, InterestAmount: 98_630, TotalAmount: 10_098_630 }),
    ];
    const amended = { ...baseContract, MonthlyPrincipalAmount: 5_000_000 };
    const afterPrincipal = reschedulePrincipalPlanAfterCollection(before, baseContract, amended)!;
    const repriced = repriceUnpaidInterestAfterPrincipalEdit(before, afterPrincipal, baseContract, amended);

    // Kỳ 1 đã thu giữ nguyên tham chiếu
    expect(repriced[0]).toBe(afterPrincipal[0]);
    // Kỳ 2 dư nợ đầu kỳ không đổi (20M) nên lãi không đổi
    expect(repriced[1]).toBe(afterPrincipal[1]);
    // Kỳ 3 dư nợ đầu kỳ tăng từ 10M lên 15M (30M - 10M - 5M) => lãi = 15M * 0.12 * 30 / 365 = 147_945
    expect(repriced[2].InterestAmount).toBe(147_945);
    expect(repriced[2].TotalAmount).toBe(afterPrincipal[2].PrincipalAmount + 147_945);
    expect(repriced.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(30_000_000);
  });

  it('không ghi đè lãi mock khi hợp đồng không có lãi suất (nextInterest === prevInterest)', () => {
    const noRate = { ...baseContract, InterestRate: undefined } as LoanContract;
    const before = [
      daCo({ Id: 1, PeriodNumber: 1, DueDate: '2024-07-31', PrincipalAmount: 10_000_000, InterestAmount: 50_000, IsPaid: true, ActualPaidPrincipal: 10_000_000, ActualPaidInterest: 50_000 }),
      daCo({ Id: 2, PeriodNumber: 2, DueDate: '2024-08-31', PrincipalAmount: 10_000_000, InterestAmount: 50_000 }),
      daCo({ Id: 3, PeriodNumber: 3, DueDate: '2024-09-30', PrincipalAmount: 10_000_000, InterestAmount: 50_000 }),
    ];
    const amended = { ...noRate, MonthlyPrincipalAmount: 5_000_000 };
    const afterPrincipal = reschedulePrincipalPlanAfterCollection(before, noRate, amended)!;
    const repriced = repriceUnpaidInterestAfterPrincipalEdit(before, afterPrincipal, noRate, amended);

    expect(repriced[1]).toBe(afterPrincipal[1]);
    expect(repriced[2]).toBe(afterPrincipal[2]);
    expect(repriced[2].InterestAmount).toBe(50_000);
  });
});
