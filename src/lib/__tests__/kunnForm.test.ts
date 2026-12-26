import { describe, it, expect } from 'vitest';
import { blankFormFields, buildKunnPayload, checkLoanAmount, checkMonthlyPrincipal, contractToFormFields, generateKunnSchedule, inheritMissingKunnTenor, kunnPrincipalPlan, kunnScheduleInputs, nextKunnNumberFor } from '../kunnForm';
import type { CreditContract, LoanContract } from '../../types';
import { generateSchedule, isBulletPrincipal, recalculateSchedules } from '../loanMath';
import { scheduleRowsForContract } from '../scheduleSync';
import { reschedulePrincipalPlanAfterCollection } from '../kunnScheduleEdit';

const hdtdCha: CreditContract[] = [
  {
    Id: 7,
    CustomerId: 6,
    HdtdNumber: '2002/HDTD/9653222',
    ContractStartDate: '2025-07-24',
    ContractEndDate: '2026-07-24',
  } as CreditContract,
];

describe('Kỳ hạn đã khai trên HĐTD và KUNN', () => {
  it.each([36, 72, 120, 240])('bổ sung %i tháng cho KUNN vay từng lần thiếu cả hai trường', months => {
    const loan = { LoanMethod: 'Cho vay từng lần', KunnTenor: null, LoanTenorMonths: null } as Partial<LoanContract>;
    expect(inheritMissingKunnTenor(loan, { LoanTenorMonths: months })).toMatchObject({
      LoanTenorMonths: months, KunnTenor: `${months} tháng`,
    });
  });

  it.each([
    { LoanMethod: 'Cho vay từng lần', KunnTenor: '84 tháng' },
    { LoanMethod: 'Cho vay từng lần', LoanTenorMonths: 60 },
    { LoanMethod: 'Hạn mức tín dụng' },
  ])('giữ kỳ hạn hiện có và quy tắc của hạn mức (%j)', loan => {
    expect(inheritMissingKunnTenor(loan, { LoanTenorMonths: 120 })).toBe(loan);
  });
});

describe('Ngày bắt đầu trả gốc theo GNN', () => {
  it('nhận 18.056.000đ mỗi kỳ khi đủ 72 kỳ gốc trước ngày đáo hạn danh nghĩa', () => {
    const loan = {
      Id: 1, LoanAmount: 1_300_000_000, MonthlyPrincipalAmount: 18_056_000,
      DisbursementDate: '2025-12-20', RepaymentStartDate: '2026-01-15',
      PrincipalRepaymentStartDate: '2026-01-15', KunnDueDate: '2031-12-20',
      KunnTenor: '72 tháng', PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    } as LoanContract;
    expect(checkMonthlyPrincipal({
      ...kunnPrincipalPlan(loan), declared: 18_056_000, loanAmount: 1_300_000_000, isBullet: false,
    }).ok).toBe(true);
    const schedule = generateKunnSchedule(loan);
    expect(schedule).toHaveLength(72);
    expect(schedule.slice(0, -1).every(row => row.PrincipalAmount === 18_056_000)).toBe(true);
    expect(schedule.at(-1)).toMatchObject({ DueDate: '2031-12-15', PrincipalAmount: 18_024_000 });
    expect(schedule.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);
  });
  const loan = {
    Id: 1, LoanAmount: 120_000_000, DisbursementDate: '2024-07-30',
    RepaymentStartDate: '2024-07-31', PrincipalRepaymentStartDate: '2024-08-31',
    KunnDueDate: '2024-09-30', KunnTenor: '2 tháng', InterestRate: 0.1,
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
  } as LoanContract;

  it('thu lãi một ngày ở kỳ đầu, bắt đầu thu gốc từ ngày đã khai và giữ đủ tổng gốc', () => {
    const rows = generateKunnSchedule(loan);
    expect(rows.map(row => row.DueDate)).toEqual(['2024-07-31', '2024-08-31', '2024-09-30']);
    expect(rows.map(row => row.PrincipalAmount)).toEqual([0, 60_000_000, 60_000_000]);
    expect(rows[0].InterestAmount).toBe(Math.round(120_000_000 * 0.1 / 365));
    expect(rows.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);

    const saved = scheduleRowsForContract(rows, loan.Id).map((row, index) => ({ ...row, Id: index + 1 }));
    expect(recalculateSchedules(saved, loan).map(row => row.PrincipalAmount)).toEqual([0, 60_000_000, 60_000_000]);
  });

  it('báo ngày bắt đầu trả gốc nằm ngoài các kỳ của GNN', () => {
    expect(() => generateKunnSchedule({ ...loan, PrincipalRepaymentStartDate: '2024-08-30' }))
      .toThrow('Ngày bắt đầu trả gốc phải trùng ngày đến hạn');
  });

  it('giữ ân hạn 12 tháng khi kỳ gốc đầu dời thêm một tháng', () => {
    const loan = {
      Id: 1, LoanAmount: 120_000_000, DisbursementDate: '2025-12-17',
      RepaymentStartDate: '2025-12-20', PrincipalGracePeriodMonths: 12,
      KunnDueDate: '2027-11-20', KunnTenor: '24 tháng', InterestRate: 0.1,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    } as LoanContract;
    const deferred = { ...loan, PrincipalRepaymentStartDate: '2027-01-20' };
    const fields = contractToFormFields(deferred, []);
    const payload = buildKunnPayload({
      fields, customerId: 6, contractNumber: 'GNN-01', prefPercent: 10,
      basePercent: 0, marginPercent: 0, activeRatePercent: 10,
    });
    expect(payload).toMatchObject({ PrincipalGracePeriodMonths: 12, PrincipalRepaymentStartDate: '2027-01-20' });
    const original = generateKunnSchedule(loan);
    expect(original.find(row => row.PrincipalAmount! > 0)?.DueDate).toBe('2026-12-20');

    const rows = generateKunnSchedule({ ...deferred, ...payload });
    expect(rows.find(row => row.PrincipalAmount! > 0)?.DueDate).toBe('2027-01-20');
    expect(rows[0]).toMatchObject({ DueDate: '2025-12-20', PrincipalAmount: 0, InterestAmount: Math.round(120_000_000 * 0.1 * 3 / 365) });
    expect(rows.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);
    expect(kunnScheduleInputs(deferred)).toEqual(kunnScheduleInputs({ ...deferred, PrincipalGracePeriodMonths: 6 }));

    const collected = scheduleRowsForContract(original, loan.Id).map((row, index) => ({
      ...row, Id: index + 1, IsPaid: index === 0, ActualPaidInterest: index === 0 ? row.InterestAmount : 0,
    }));
    const adjusted = reschedulePrincipalPlanAfterCollection(collected, loan, deferred)!;
    expect(adjusted[0]).toBe(collected[0]);
    expect(adjusted.find(row => row.PrincipalAmount > 0)?.DueDate).toBe('2027-01-20');
    expect(adjusted.reduce((sum, row) => sum + row.PrincipalAmount, 0)).toBe(loan.LoanAmount);
  });
});

const dungPayload = (over: {
  CreditContractId?: number | null;
  ContractStartDate?: string;
  ContractEndDate?: string;
}, creditContracts: CreditContract[] = hdtdCha) => {
  const fields = blankFormFields(6);
  fields.contract.CreditContractId = over.CreditContractId ?? null;
  fields.contract.ContractStartDate = over.ContractStartDate ?? '';
  fields.contract.ContractEndDate = over.ContractEndDate ?? '';

  return buildKunnPayload({
    fields,
    customerId: 6,
    contractNumber: '2002/HDTD/9653222/GNN-01',
    prefPercent: 8.5,
    basePercent: 0,
    marginPercent: 0,
    activeRatePercent: 8.5,
    creditContracts,
  });
};

describe('buildKunnPayload — ngày hiệu lực HĐTD', () => {
  it('lưu phương thức mới của HĐTD và giữ lịch khai trên KUNN đã giải ngân', () => {
    const creditContracts = [{ ...hdtdCha[0], LoanMethod: 'Cho vay từng lần' }];
    const loan = {
      Id: 1, CustomerId: 6, ContractType: 0, LoanMethod: 'Hạn mức tín dụng',
      ContractNumber: '2002/HDTD/9653222/GNN-01',
      DisbursementDate: '2025-09-24', KunnDueDate: '2026-04-24',
      RepaymentStartDate: '2025-10-24', PrincipalRepaymentMethod: 'Gốc trả cuối kỳ',
      LoanAmount: 120_000_000, CurrentBalance: 120_000_000,
    } as LoanContract;
    const fields = contractToFormFields(loan, creditContracts);
    expect(fields.contract).toMatchObject({ CreditContractId: 7, LoanMethod: 'Cho vay từng lần' });

    const payload = buildKunnPayload({
      fields, creditContracts, customerId: 6, contractNumber: loan.ContractNumber!,
      prefPercent: 8, basePercent: 0, marginPercent: 0, activeRatePercent: 8,
    });
    expect(payload).toMatchObject({
      LoanMethod: 'Cho vay từng lần', LoanAmount: loan.LoanAmount,
      PrincipalRepaymentMethod: loan.PrincipalRepaymentMethod,
      RepaymentStartDate: loan.RepaymentStartDate, KunnDueDate: loan.KunnDueDate,
    });
    const schedule = generateKunnSchedule({ ...loan, ...payload });
    expect(schedule.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);
  });
  it('lập lịch KUNN theo lãi suất của từng đoạn thay vì lãi suất gần nhất', () => {
    const loan = {
      Id: 1, LoanAmount: 120_000_000, DisbursementDate: '2026-01-01',
      RepaymentStartDate: '2026-02-01', KunnDueDate: '2026-04-01', KunnTenor: '3 tháng',
      PrincipalRepaymentMethod: 'Gốc trả cuối kỳ', InterestRate: 0.139,
      PreferentialRate: 0.08, PreferentialPeriodMonths: 12,
      RateHistory: [{ id: '1', effectiveDate: '2026-02-15', ratePercent: 13.9 }],
    } as LoanContract;
    const rows = generateKunnSchedule(loan);
    expect(rows[0].InterestAmount).toBe(Math.round(120_000_000 * 0.08 * 31 / 365));
    expect(rows[1].InterestAmount).toBe(Math.round(120_000_000 * (0.08 * 14 + 0.139 * 14) / 365));
    expect(rows.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(loan.LoanAmount);
  });
  it('giữ lãi cố định ban đầu khi lưu một đợt điều chỉnh', () => {
    const fields = blankFormFields(6);
    fields.rateHistory = [{ id: '1', effectiveDate: '2026-02-15', ratePercent: 13.9 }];
    const payload = buildKunnPayload({
      fields, customerId: 6, contractNumber: 'GNN-01', prefPercent: 8,
      basePercent: 0, marginPercent: 0, activeRatePercent: 13.9,
    });
    expect(payload.InterestRate).toBe(0.08);
    expect(payload.RateHistory).toEqual(fields.rateHistory);
  });
  it('KUNN hạn mức mới chỉ có gốc kỳ cuối, giữ đủ tổng gốc giải ngân', () => {
    const fields = blankFormFields(6);
    fields.contract = { ...fields.contract, CreditContractId: 7, LoanMethod: 'Cho vay từng lần', PrincipalRepaymentMethod: 'Trả đều hàng tháng' };
    fields.loanAmount = '120.000.000';
    fields.monthlyPrincipal = '40.000.000';
    const payload = buildKunnPayload({
      fields, customerId: 6, contractNumber: 'GNN-01', prefPercent: 8.5,
      basePercent: 0, marginPercent: 0, activeRatePercent: 8.5,
      creditContracts: [{ ...hdtdCha[0], LoanMethod: 'Hạn mức tín dụng' }],
    });
    expect(payload.PrincipalRepaymentMethod).toBe('Gốc trả cuối kỳ');
    expect(payload.MonthlyPrincipalAmount).toBeNull();
    const rows = generateSchedule(1, payload.LoanAmount!, 0.085, '2026-10-01', 3, isBulletPrincipal(payload));
    expect(rows.map(row => row.PrincipalAmount)).toEqual([0, 0, 120_000_000]);
    expect(rows.reduce((sum, row) => sum + (row.PrincipalAmount ?? 0), 0)).toBe(payload.LoanAmount);
  });
  it('lấy ngày từ HĐTD cha, không lấy số form tự tính', () => {
    const p = dungPayload({
      CreditContractId: 7,
      ContractStartDate: '2025-07-24',
      ContractEndDate: '2026-07-25',
    });

    expect(p.ContractStartDate).toBe('2025-07-24');
    expect(p.ContractEndDate).toBe('2026-07-24');
  });

  it('form để trống vẫn lấy được ngày của cha', () => {
    const p = dungPayload({ CreditContractId: 7 });
    expect(p.ContractEndDate).toBe('2026-07-24');
  });

  it('không tra ra HĐTD cha thì giữ nguyên số trên form, không xoá trắng', () => {
    const p = dungPayload({
      CreditContractId: 999,
      ContractStartDate: '2025-01-01',
      ContractEndDate: '2026-01-01',
    });

    expect(p.ContractStartDate).toBe('2025-01-01');
    expect(p.ContractEndDate).toBe('2026-01-01');
  });

  it('chưa gắn HĐTD cha thì cũng giữ nguyên số trên form', () => {
    const p = dungPayload({
      CreditContractId: null,
      ContractStartDate: '2025-03-05',
      ContractEndDate: '2026-03-05',
    });

    expect(p.ContractEndDate).toBe('2026-03-05');
  });

  it('không còn ghi cột HdtdDueDate đã chết', () => {
    const p = dungPayload({ CreditContractId: 7 });
    expect('HdtdDueDate' in p).toBe(false);
  });

  it('giữ CurrentBalance = 0 khi tích IsSettled hoặc nhập rõ số dư 0, không bị đổi ngược về LoanAmount', () => {
    const fields = blankFormFields(6);
    fields.loanAmount = '2.000.000.000';
    fields.currentBalance = '0';
    const p1 = buildKunnPayload({
      fields, customerId: 6, contractNumber: 'GNN-01',
      prefPercent: 8.5, basePercent: 0, marginPercent: 0, activeRatePercent: 8.5,
    });
    expect(p1.CurrentBalance).toBe(0);

    const fieldsSettled = blankFormFields(6);
    fieldsSettled.loanAmount = '2.000.000.000';
    fieldsSettled.currentBalance = '2.000.000.000';
    fieldsSettled.contract.IsSettled = true;
    const p2 = buildKunnPayload({
      fields: fieldsSettled, customerId: 6, contractNumber: 'GNN-02',
      prefPercent: 8.5, basePercent: 0, marginPercent: 0, activeRatePercent: 8.5,
    });
    expect(p2.CurrentBalance).toBe(0);
  });
});

describe('checkLoanAmount — số tiền vay KUNN', () => {
  it('bỏ trống thì chặn', () => {
    const r = checkLoanAmount(0);
    expect(r.ok).toBe(false);
    expect(r.message).toContain('Số tiền vay');
  });

  it('số âm thì chặn', () => {
    expect(checkLoanAmount(-1_000_000).ok).toBe(false);
  });

  it('không phải số thì chặn', () => {
    expect(checkLoanAmount(NaN).ok).toBe(false);
  });

  it('số dương thì cho qua', () => {
    expect(checkLoanAmount(100_000_000).ok).toBe(true);
    expect(checkLoanAmount(1).ok).toBe(true);
  });
});

describe('buildKunnPayload & contractToFormFields — lãi suất 0% (#10)', () => {
  it('điền "0" vào form khi PreferentialRate hoặc BaseRate bằng 0', () => {
    const loan = {
      Id: 1,
      CustomerId: 6,
      ContractNumber: 'GNN-01',
      PreferentialRate: 0,
      BaseRate: 0,
      InterestRate: 0,
    } as LoanContract;
    const fields = contractToFormFields(loan, []);
    expect(fields.ratePreferential).toBe('0');
    expect(fields.rateBase).toBe('0');
  });

  it('giữ InterestRate = 0 khi chuyển khoản vay cũ về 0% (ưu đãi hoặc thả nổi)', () => {
    const fieldsPref = blankFormFields(6);
    fieldsPref.contract.InterestRate = 0.08;
    fieldsPref.rateMode = 'pref';
    fieldsPref.ratePreferential = '0';
    fieldsPref.ratePreferentialMonths = '0';
    const payloadPref = buildKunnPayload({
      fields: fieldsPref,
      customerId: 6,
      contractNumber: 'GNN-01',
      prefPercent: 0,
      basePercent: 0,
      marginPercent: 0,
      activeRatePercent: 0,
    });
    expect(payloadPref.InterestRate).toBe(0);

    const fieldsPrefTerm = blankFormFields(6);
    fieldsPrefTerm.contract.InterestRate = 0.08;
    fieldsPrefTerm.rateMode = 'pref';
    fieldsPrefTerm.ratePreferential = '0';
    fieldsPrefTerm.ratePreferentialMonths = '12';
    const payloadPrefTerm = buildKunnPayload({
      fields: fieldsPrefTerm,
      customerId: 6,
      contractNumber: 'GNN-02',
      prefPercent: 0,
      basePercent: 0,
      marginPercent: 0,
      activeRatePercent: 0,
    });
    expect(payloadPrefTerm.InterestRate).toBe(0);

    const fieldsBase = blankFormFields(6);
    fieldsBase.contract.InterestRate = 0.095;
    fieldsBase.rateMode = 'base';
    fieldsBase.rateBase = '0';
    const payloadBase = buildKunnPayload({
      fields: fieldsBase,
      customerId: 6,
      contractNumber: 'GNN-03',
      prefPercent: 0,
      basePercent: 0,
      marginPercent: 0,
      activeRatePercent: 0,
    });
    expect(payloadBase.InterestRate).toBe(0);
  });
});

describe('nextKunnNumberFor — dùng MAX + 1 không đếm số dòng', () => {
  it('sinh số tiếp theo theo MAX + 1 khi có KUNN bị xóa giữa dãy', () => {
    const contracts = [
      { Id: 1, ContractNumber: 'HD01/GNN-01' } as LoanContract,
      { Id: 3, ContractNumber: 'HD01/GNN-03' } as LoanContract,
      { Id: 9, ContractNumber: 'HD02/GNN-09' } as LoanContract,
    ];
    expect(nextKunnNumberFor('HD01', contracts)).toBe('HD01/GNN-04');
  });

  it('số HĐTD rỗng trả về giá trị mặc định', () => {
    expect(nextKunnNumberFor('  ', [])).toBe('HĐTD-01/GNN-01');
  });
});
