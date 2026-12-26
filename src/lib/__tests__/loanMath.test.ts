import { describe, it, expect } from 'vitest';
import {
  addMonthsToDate,
  parseKunnTenorMonths,
  parseDateParts,
  getDaysBetween,
  roundPrincipalCore,
  PRINCIPAL_ROUND_MODE,
  generateSchedule,
  calculateOverdueDaysFromDates,
  getAutoDebtGroupInfo,
  debtGroupFromOverdueDays,
  recalculateSchedules,
  repriceUnpaidScheduleInterest,
  kunnPrincipal,
  computeOutstandingBalance,
  isBulletPrincipal,
  overdueDaysOfSchedule,
  computeSchedulePenalty,
  redateSchedules,
  schedulePaymentStatus,
  paidPrincipalOf,
  buildDueDateSequence,
  applyMaturityToDueDates,
  maturityDateOf,
  outstandingOf,
  canQuickSettle,
  markSchedulePaidOnTime,
  computeOutstandingBalance as _cob,
} from '../loanMath';
import type { RepaymentSchedule, LoanContract } from '../../types';

describe('addMonthsToDate', () => {
  it('cộng tháng bình thường, giữ nguyên ngày', () => {
    expect(addMonthsToDate('2026-01-15', 1)).toBe('2026-02-15');
    expect(addMonthsToDate('2026-01-15', 12)).toBe('2027-01-15');
  });

  it('kẹp về ngày cuối tháng khi tháng đích ngắn hơn', () => {
    expect(addMonthsToDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDate('2026-03-31', 1)).toBe('2026-04-30');
  });

  it('xử lý năm nhuận', () => {
    expect(addMonthsToDate('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('trả chuỗi rỗng khi đầu vào không hợp lệ', () => {
    expect(addMonthsToDate(null, 3)).toBe('');
    expect(addMonthsToDate('2026-01-15', 0)).toBe('');
    expect(addMonthsToDate('không-phải-ngày', 3)).toBe('');
  });
});

describe('parseKunnTenorMonths', () => {
  it('bóc số tháng từ chuỗi kỳ hạn', () => {
    expect(parseKunnTenorMonths('12 tháng')).toBe(12);
    expect(parseKunnTenorMonths('6')).toBe(6);
  });

  it('trả 0 khi không có số', () => {
    expect(parseKunnTenorMonths('')).toBe(0);
    expect(parseKunnTenorMonths(null)).toBe(0);
    expect(parseKunnTenorMonths('không xác định')).toBe(0);
  });
});

describe('parseDateParts', () => {
  it('tách đúng, tháng là 0-indexed', () => {
    expect(parseDateParts('2026-08-03')).toEqual({ y: 2026, m: 7, d: 3 });
  });

  it('trả null khi sai định dạng', () => {
    expect(parseDateParts('03/08/2026')).toBeNull();
    expect(parseDateParts(null)).toBeNull();
  });
});

describe('getDaysBetween', () => {
  it('đếm đúng số ngày thực tế', () => {
    expect(getDaysBetween('2026-01-15', '2026-02-15')).toBe(31);
    expect(getDaysBetween('2026-02-15', '2026-03-15')).toBe(28);
  });

  it('không bị lệch do đổi giờ mùa (dùng UTC)', () => {
    expect(getDaysBetween('2026-03-01', '2026-04-01')).toBe(31);
  });

  it('tối thiểu 1 ngày, kể cả khi hai mốc trùng nhau', () => {
    expect(getDaysBetween('2026-01-15', '2026-01-15')).toBe(1);
  });

  it('trả 30 khi chuỗi ngày không hợp lệ', () => {
    expect(getDaysBetween('sai', '2026-01-15')).toBe(30);
  });
});

describe('roundPrincipalCore', () => {
  it('mặc định làm tròn LÊN theo bước 10.000, đúng như giấy nhận nợ', () => {
    expect(PRINCIPAL_ROUND_MODE).toBe('10k');
    expect(roundPrincipalCore(4_166_667)).toBe(4_170_000);
    expect(roundPrincipalCore(4_170_000)).toBe(4_170_000);
    expect(roundPrincipalCore(4_170_001)).toBe(4_180_000);
  });

  it('vẫn làm tròn được theo bước 1.000 khi khai rõ', () => {
    expect(roundPrincipalCore(10_500, '1k')).toBe(11_000);
    expect(roundPrincipalCore(10_001, '1k')).toBe(11_000);
    expect(roundPrincipalCore(10_000, '1k')).toBe(10_000);
  });

  it('hỗ trợ bước 10k và 50k', () => {
    expect(roundPrincipalCore(10_500, '10k')).toBe(20_000);
    expect(roundPrincipalCore(10_500, '50k')).toBe(50_000);
  });

  it('chế độ exact chỉ làm tròn số học', () => {
    expect(roundPrincipalCore(10_500.4, 'exact')).toBe(10_500);
  });

  it('trả 0 với đầu vào không dương', () => {
    expect(roundPrincipalCore(0)).toBe(0);
    expect(roundPrincipalCore(0, '1k')).toBe(0);
  });
});

describe('khớp giấy nhận nợ thật — PNAT.CN.03111223/GNN-01', () => {
  const GOC = 500_000_000;
  const KY_HAN = 120;

  it('gốc mỗi kỳ 4.170.000đ, kỳ cuối 3.770.000đ như chứng từ', () => {
    const s = generateSchedule(1, GOC, 8, '2024-01-15', KY_HAN, false, '2023-12-19');
    expect(s[0].PrincipalAmount).toBe(4_170_000);
    expect(s[KY_HAN - 2].PrincipalAmount).toBe(4_170_000);
    expect(s[KY_HAN - 1].PrincipalAmount).toBe(3_770_000);
  });

  it('BẤT BIẾN: tổng gốc vẫn bằng đúng số tiền vay', () => {
    const s = generateSchedule(1, GOC, 8, '2024-01-15', KY_HAN, false, '2023-12-19');
    expect(s.reduce((sum, k) => sum + (k.PrincipalAmount || 0), 0)).toBe(GOC);
  });

  it('đủ 120 kỳ, kỳ đầu 15/01/2024, các kỳ sau ngày 15 hàng tháng', () => {
    const s = generateSchedule(1, GOC, 8, '2024-01-15', KY_HAN, false, '2023-12-19');
    expect(s.length).toBe(KY_HAN);
    expect(s[0].DueDate).toBe('2024-01-15');
    expect(s[1].DueDate).toBe('2024-02-15');
  });
});

describe('generateSchedule — bất biến quan trọng nhất', () => {
  it('TỔNG GỐC CÁC KỲ PHẢI BẰNG ĐÚNG SỐ TIỀN VAY (trả đều)', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15');
    const tongGoc = s.reduce((sum, k) => sum + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(100_000_000);
  });

  it('TỔNG GỐC PHẢI BẰNG SỐ TIỀN VAY (gốc cuối kỳ)', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 12, true, '2026-01-15');
    const tongGoc = s.reduce((sum, k) => sum + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(100_000_000);
  });

  it('TỔNG GỐC PHẢI BẰNG SỐ TIỀN VAY (có ân hạn gốc)', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15', undefined, 3);
    const tongGoc = s.reduce((sum, k) => sum + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(100_000_000);
  });

  it('TỔNG GỐC PHẢI BẰNG SỐ TIỀN VAY (có trả trước hạn)', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15',
      undefined, 0, 20_000_000, 4, 'reduce_monthly'
    );
    const tongGoc = s.reduce((sum, k) => sum + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(100_000_000);
  });
});

describe('generateSchedule — phân bổ gốc', () => {
  it('gốc cuối kỳ: các kỳ giữa bằng 0, kỳ cuối trả toàn bộ', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 6, true, '2026-01-15');
    expect(s).toHaveLength(6);
    expect(s.slice(0, 5).every(k => k.PrincipalAmount === 0)).toBe(true);
    expect(s[5].PrincipalAmount).toBe(100_000_000);
  });

  it('trả đều: gốc hằng số ở các kỳ giữa, kỳ cuối gánh phần dư', () => {
    const s = generateSchedule(1, 120_000_000, 10, '2026-02-15', 12, false, '2026-01-15');
    expect(s).toHaveLength(12);

    expect(s.slice(0, 11).every(k => k.PrincipalAmount === 10_000_000)).toBe(true);
    expect(s[11].PrincipalAmount).toBe(10_000_000);
  });

  it('ân hạn gốc: đúng N kỳ đầu không trả gốc', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15', undefined, 3);
    expect(s.slice(0, 3).every(k => k.PrincipalAmount === 0)).toBe(true);
    expect((s[3].PrincipalAmount || 0)).toBeGreaterThan(0);
  });

  it('dư nợ không bao giờ âm', () => {
    const s = generateSchedule(1, 5_000_000, 10, '2026-02-15', 24, false, '2026-01-15');
    expect(s.every(k => (k.PrincipalAmount || 0) >= 0)).toBe(true);
  });
});

describe('generateSchedule — tính lãi', () => {
  it('lãi = dư nợ × lãi suất năm × số ngày thực tế / 365', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 1, true, '2026-01-15');

    const kyVong = Math.round(100_000_000 * 0.1 * (31 / 365));
    expect(s[0].InterestAmount).toBe(kyVong);
  });

  it('nhận lãi suất cả dạng phần trăm (10) lẫn thập phân (0.1)', () => {
    const a = generateSchedule(1, 100_000_000, 10, '2026-02-15', 1, true, '2026-01-15');
    const b = generateSchedule(1, 100_000_000, 0.1, '2026-02-15', 1, true, '2026-01-15');
    expect(a[0].InterestAmount).toBe(b[0].InterestAmount);
  });

  it('lãi TÍNH TRÊN MỖI NGÀY giảm dần theo dư nợ', () => {
    const s = generateSchedule(1, 120_000_000, 10, '2026-02-15', 12, false, '2026-01-15');
    const laiMoiNgay = s.map((k, i) => {
      const truoc = i === 0 ? '2026-01-15' : s[i - 1].DueDate!;
      return k.InterestAmount! / getDaysBetween(truoc, k.DueDate!);
    });
    for (let i = 1; i < laiMoiNgay.length; i++) {
      expect(laiMoiNgay[i]).toBeLessThan(laiMoiNgay[i - 1]);
    }
  });

  it('lãi CÓ THỂ TĂNG so với kỳ trước khi kỳ đó dài hơn — đúng chuẩn số ngày thực tế/365', () => {
    const s = generateSchedule(1, 120_000_000, 10, '2026-02-15', 12, false, '2026-01-15');
    expect(getDaysBetween(s[1].DueDate!, s[2].DueDate!)).toBe(31);
    expect(getDaysBetween(s[0].DueDate!, s[1].DueDate!)).toBe(28);
    expect(s[2].InterestAmount!).toBeGreaterThan(s[1].InterestAmount!);
  });

  it('áp đúng lãi suất theo lịch sử điều chỉnh', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 3, true, '2026-01-15',
      undefined, 0, 0, 0, 'reduce_monthly',
      [
        { id: '1', effectiveDate: '2026-01-01', ratePercent: 10 },
        { id: '2', effectiveDate: '2026-03-01', ratePercent: 20 },
      ]
    );
    const laiKy1TheoRate10 = Math.round(100_000_000 * 0.1 * (31 / 365));
    expect(s[0].InterestAmount).toBe(laiKy1TheoRate10);
    expect(s[2].InterestAmount).toBe(Math.round(100_000_000 * 0.2 * (31 / 365)));
  });

  it('áp lãi suất ưu đãi trong N kỳ đầu rồi chuyển sang lãi sau ưu đãi', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 4, true, '2026-01-15',
      undefined, 0, 0, 0, 'reduce_monthly', undefined,
      { prefRate: 6, prefMonths: 2, postPrefRate: 12 }
    );
    expect(s[0].InterestAmount).toBe(Math.round(100_000_000 * 0.06 * (31 / 365)));
    expect(s[2].InterestAmount).toBe(Math.round(100_000_000 * 0.12 * (31 / 365)));
  });

  it('KHÔNG bỏ kỳ ưu đãi khi hợp đồng có thêm mốc điều chỉnh', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 5, true, '2026-01-15',
      undefined, 0, 0, 0, 'reduce_monthly',
      [{ id: '1', effectiveDate: '2026-05-15', ratePercent: 20 }],
      { prefRate: 6, prefMonths: 2, postPrefRate: 12 }
    );

    expect(s[0].InterestAmount).toBe(Math.round(100_000_000 * 0.06 * (31 / 365)));
    expect(s[2].InterestAmount).toBe(Math.round(100_000_000 * 0.12 * (31 / 365)));
    expect(s[4].InterestAmount).toBe(Math.round(100_000_000 * 0.20 * (31 / 365)));
  });

  it('mốc đổi lãi rơi giữa kỳ thì tách lãi theo số ngày', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 3, true, '2026-01-15',
      undefined, 0, 0, 0, 'reduce_monthly',
      [{ id: '1', effectiveDate: '2026-03-01', ratePercent: 20 }]
    );

    const kyGomHaiDoan = Math.round(
      100_000_000 * 0.10 * (14 / 365) + 100_000_000 * 0.20 * (14 / 365)
    );
    expect(s[1].InterestAmount).toBe(kyGomHaiDoan);
    expect(s[2].InterestAmount).toBe(Math.round(100_000_000 * 0.20 * (31 / 365)));
  });

  it('tách lãi giữa kỳ vẫn giữ đúng tổng số ngày của kỳ', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 2, true, '2026-01-15',
      undefined, 0, 0, 0, 'reduce_monthly',
      [{ id: '1', effectiveDate: '2026-03-01', ratePercent: 10 }]
    );

    expect(s[1].InterestAmount).toBe(Math.round(100_000_000 * 0.10 * (28 / 365)));
  });
});

describe('generateSchedule — ngày đến hạn', () => {
  it('kỳ 1 đúng ngày bắt đầu trả nợ, các kỳ sau cách nhau 1 tháng', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 3, true, '2026-01-15');
    expect(s.map(k => k.DueDate)).toEqual(['2026-02-15', '2026-03-15', '2026-04-15']);
  });

  it('kẹp ngày đến hạn về cuối tháng khi tháng ngắn', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-01-31', 3, true, '2026-01-01');
    expect(s.map(k => k.DueDate)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
});

describe('generateSchedule — trả trước hạn', () => {
  it('kỳ trả trước hạn có gốc lớn hơn và ghi số tiền vào cột riêng', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15',
      undefined, 0, 20_000_000, 4, 'reduce_monthly'
    );
    expect(s[3].PrincipalAmount!).toBeGreaterThan(s[2].PrincipalAmount!);
    expect(s[3].PrepaidPrincipalAmount).toBeGreaterThan(0);
  });

  it('trả trước hạn làm giảm gốc phải trả các kỳ sau', () => {
    const s = generateSchedule(
      1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15',
      undefined, 0, 20_000_000, 4, 'reduce_monthly'
    );
    expect(s[4].PrincipalAmount!).toBeLessThan(s[2].PrincipalAmount!);
  });
});

describe('generateSchedule — TotalAmount', () => {
  it('luôn bằng gốc cộng lãi ở mọi kỳ', () => {
    const s = generateSchedule(1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15');
    for (const k of s) {
      expect(k.TotalAmount).toBe((k.PrincipalAmount || 0) + (k.InterestAmount || 0));
    }
  });
});

describe('calculateOverdueDaysFromDates', () => {
  it('trả đúng hạn hoặc sớm thì 0 ngày', () => {
    expect(calculateOverdueDaysFromDates('2026-03-15', '2026-03-15')).toBe(0);
    expect(calculateOverdueDaysFromDates('2026-03-10', '2026-03-15')).toBe(0);
  });

  it('đếm đúng số ngày trả chậm', () => {
    expect(calculateOverdueDaysFromDates('2026-03-20', '2026-03-15')).toBe(5);
    expect(calculateOverdueDaysFromDates('2026-04-15', '2026-03-15')).toBe(31);
  });

  it('thiếu ngày thì trả 0', () => {
    expect(calculateOverdueDaysFromDates(null, '2026-03-15')).toBe(0);
    expect(calculateOverdueDaysFromDates('2026-03-20', null)).toBe(0);
  });
});

describe('debtGroupFromOverdueDays — ngưỡng nhóm nợ dùng chung', () => {
  it('dưới 10 ngày là Nhóm 1', () => {
    expect(debtGroupFromOverdueDays(0)).toBe(1);
    expect(debtGroupFromOverdueDays(9)).toBe(1);
  });
  it('10–90 ngày là Nhóm 2 (ca người dùng: trễ 22 ngày)', () => {
    expect(debtGroupFromOverdueDays(10)).toBe(2);
    expect(debtGroupFromOverdueDays(22)).toBe(2);
    expect(debtGroupFromOverdueDays(90)).toBe(2);
  });
  it('91–180 ngày là Nhóm 3', () => {
    expect(debtGroupFromOverdueDays(91)).toBe(3);
    expect(debtGroupFromOverdueDays(180)).toBe(3);
  });
  it('181–360 ngày là Nhóm 4', () => {
    expect(debtGroupFromOverdueDays(181)).toBe(4);
    expect(debtGroupFromOverdueDays(360)).toBe(4);
  });
  it('trên 360 ngày là Nhóm 5', () => {
    expect(debtGroupFromOverdueDays(361)).toBe(5);
    expect(debtGroupFromOverdueDays(813)).toBe(5);
  });
});

describe('getAutoDebtGroupInfo — phân nhóm nợ theo quy định', () => {
  const ky = (dueDate: string, isPaid = false): RepaymentSchedule =>
    ({ Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: dueDate, PrincipalAmount: 0,
       InterestAmount: 0, TotalAmount: 0, IsPaid: isPaid } as RepaymentSchedule);

  it('Nhóm 1 khi chưa có kỳ nào quá hạn', () => {
    expect(getAutoDebtGroupInfo([ky('2026-12-31')], '2026-08-03').debtGroup).toBe(1);
  });

  it('Nhóm 1 khi quá hạn dưới 10 ngày', () => {
    const r = getAutoDebtGroupInfo([ky('2026-07-28')], '2026-08-03');
    expect(r.maxOverdueDays).toBe(6);
    expect(r.debtGroup).toBe(1);
  });

  it('Nhóm 2 — quá hạn 10 đến 90 ngày', () => {
    expect(getAutoDebtGroupInfo([ky('2026-07-24')], '2026-08-03').debtGroup).toBe(2);
    expect(getAutoDebtGroupInfo([ky('2026-05-05')], '2026-08-03').debtGroup).toBe(2);
  });

  it('Nhóm 3 — quá hạn 91 đến 180 ngày', () => {
    expect(getAutoDebtGroupInfo([ky('2026-05-04')], '2026-08-03').debtGroup).toBe(3);
    expect(getAutoDebtGroupInfo([ky('2026-02-05')], '2026-08-03').debtGroup).toBe(3);
  });

  it('Nhóm 4 — quá hạn 181 đến 360 ngày', () => {
    expect(getAutoDebtGroupInfo([ky('2026-02-03')], '2026-08-03').debtGroup).toBe(4);
    expect(getAutoDebtGroupInfo([ky('2025-08-09')], '2026-08-03').debtGroup).toBe(4);
  });

  it('Nhóm 5 — quá hạn trên 360 ngày', () => {
    expect(getAutoDebtGroupInfo([ky('2025-08-07')], '2026-08-03').debtGroup).toBe(5);
  });

  it('BỎ QUA các kỳ đã thanh toán', () => {
    const r = getAutoDebtGroupInfo([ky('2024-01-01', true), ky('2026-12-31')], '2026-08-03');
    expect(r.debtGroup).toBe(1);
    expect(r.maxOverdueDays).toBe(0);
  });

  it('lấy kỳ quá hạn LÂU NHẤT trong các kỳ chưa trả', () => {
    const r = getAutoDebtGroupInfo(
      [ky('2026-07-20'), ky('2026-01-15'), ky('2026-07-01')], '2026-08-03'
    );
    expect(r.worstDueDate).toBe('2026-01-15');
    expect(r.maxOverdueDays).toBe(200);
    expect(r.debtGroup).toBe(4);
  });

  it('không có lịch trả nợ thì mặc định Nhóm 1', () => {
    expect(getAutoDebtGroupInfo([], '2026-08-03').debtGroup).toBe(1);
    expect(getAutoDebtGroupInfo(undefined, '2026-08-03').debtGroup).toBe(1);
  });
});

describe('recalculateSchedules', () => {
  const hopDong = {
    Id: 1, CustomerId: 1, ContractNumber: 'HD/GNN-01', ContractType: 0,
    LoanAmount: 120_000_000, InterestRate: 0.1,
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    DisbursementDate: '2026-01-15',
  } as any;

  const lich = (n: number) => Array.from({ length: n }, (_, i) => ({
    Id: i + 1, ContractId: 1, PeriodNumber: i + 1,
    DueDate: `2026-${String(i + 2).padStart(2, '0')}-15`,
    PrincipalAmount: 0, InterestAmount: 0, TotalAmount: 0, IsPaid: false,
  } as RepaymentSchedule));

  it('TỔNG GỐC vẫn bằng đúng số tiền vay sau khi tính lại', () => {
    const r = recalculateSchedules(lich(11), hopDong);
    const tongGoc = r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(120_000_000);
  });

  it('TotalAmount luôn bằng gốc cộng lãi cộng phạt', () => {
    const r = recalculateSchedules(lich(11), hopDong);
    for (const k of r) {
      expect(k.TotalAmount).toBe((k.PrincipalAmount || 0) + (k.InterestAmount || 0));
    }
  });

  it('kỳ đã thanh toán: gốc phải trả giữ theo lịch, số thực thu ghi riêng', () => {
    const l = lich(11);
    l[0] = { ...l[0], IsPaid: true, ActualPaidPrincipal: 20_000_000, ActualPaidInterest: 999_000 };
    const r = recalculateSchedules(l, hopDong);

    expect(r[0].PrincipalAmount).toBe(10_910_000);
    expect(r[0].ActualPaidPrincipal).toBe(20_000_000);
    expect(r[0].ActualPaidInterest).toBe(999_000);
    expect(r[0].TotalAmount).toBe(10_910_000 + r[0].InterestAmount);
  });

  it('khách trả vượt gốc của kỳ thì dư nợ giảm theo số thực thu', () => {
    const l = lich(11);
    l[0] = { ...l[0], IsPaid: true, ActualPaidPrincipal: 20_000_000 };
    const r = recalculateSchedules(l, hopDong);

    expect(computeOutstandingBalance(r, hopDong)).toBe(120_000_000 - 20_000_000);
  });

  it('trả trước hạn làm GIẢM gốc phải trả các kỳ sau', () => {
    const l = lich(11);
    l[2] = { ...l[2], PrepaidPrincipalAmount: 30_000_000 };
    const r = recalculateSchedules(l, hopDong);
    expect(r[2].PrincipalAmount!).toBeGreaterThan(r[1].PrincipalAmount!);
    expect(r[3].PrincipalAmount!).toBeLessThan(r[1].PrincipalAmount!);
  });

  it('trả trước hạn KHÔNG làm sai tổng gốc', () => {
    const l = lich(11);
    l[2] = { ...l[2], PrepaidPrincipalAmount: 30_000_000 };
    const r = recalculateSchedules(l, hopDong);
    const tongGoc = r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0);
    expect(tongGoc).toBe(120_000_000);
  });

  it('trả trước hạn TRONG lúc còn ân hạn gốc: để dành bù vào các kỳ đầu sau ân hạn, mức gốc mỗi kỳ giữ nguyên, kỳ cuối không dồn cục', () => {
    const hd = { ...hopDong, LoanAmount: 960_000_000, PrincipalGracePeriodMonths: 18 };
    const l = lich(120);
    l[1] = { ...l[1], PrepaidPrincipalAmount: 8_000_000 };
    l[2] = { ...l[2], PrepaidPrincipalAmount: 8_000_000 };
    const r = recalculateSchedules(l, hd);

    const m = roundPrincipalCore(960_000_000 / 102);
    expect(r[1].PrincipalAmount).toBe(8_000_000);
    expect(r[18].PrincipalAmount).toBe(0);
    expect(r[19].PrincipalAmount).toBe(m - (16_000_000 - m));
    expect(r[20].PrincipalAmount).toBe(m);
    expect(r[r.length - 1].PrincipalAmount!).toBeLessThanOrEqual(m);
    expect(r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0)).toBe(960_000_000);
  });

  it('trả trước kiểu Vietbank: bù vào gốc chính kỳ đó và các kỳ kế tiếp cho tới khi hết, các kỳ được bù chỉ còn lãi', () => {
    const l = lich(12);
    l[2] = { ...l[2], PrepaidPrincipalAmount: 25_000_000 };
    const r = recalculateSchedules(l, hopDong);
    expect(r.map(k => k.PrincipalAmount)).toEqual([
      10_000_000, 10_000_000, 25_000_000, 0, 5_000_000,
      10_000_000, 10_000_000, 10_000_000, 10_000_000, 10_000_000, 10_000_000, 10_000_000,
    ]);
  });

  it('trả trước gần hết khoản vay: phần gốc còn lại dồn kỳ cuối, tổng gốc vẫn bằng tiền vay', () => {
    const l = lich(12);
    l[1] = { ...l[1], PrepaidPrincipalAmount: 105_000_000 };
    const r = recalculateSchedules(l, hopDong);
    expect(r.map(k => k.PrincipalAmount)).toEqual([
      10_000_000, 105_000_000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5_000_000,
    ]);
    expect(r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0)).toBe(120_000_000);
  });

  it('cộng lãi phạt quá hạn vào tổng phải trả của kỳ', () => {
    const l = lich(11);
    l[1] = { ...l[1], OverdueInterestAmount: 500_000 };
    const r = recalculateSchedules(l, hopDong);
    expect(r[1].TotalAmount).toBe((r[1].PrincipalAmount || 0) + (r[1].InterestAmount || 0) + 500_000);
  });

  it('gốc trả cuối kỳ: chỉ kỳ cuối trả gốc', () => {
    const bullet = { ...hopDong, PrincipalRepaymentMethod: 'Gốc trả cuối kỳ' };
    const r = recalculateSchedules(lich(6), bullet);
    expect(r.slice(0, 5).every(k => k.PrincipalAmount === 0)).toBe(true);
    expect(r[5].PrincipalAmount).toBe(120_000_000);
  });

  it('lịch rỗng trả về mảng rỗng', () => {
    expect(recalculateSchedules([], hopDong)).toEqual([]);
  });
});

describe('trả trước hạn trên kỳ ĐÃ thanh toán', () => {
  const hopDongHM = {
    Id: 1, CustomerId: 1, ContractNumber: 'HĐTD-01/GNN-01', ContractType: 0,
    LoanAmount: 3_800_000_000, InterestRate: 0.085,
    LoanMethod: 'Hạn mức tín dụng',
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    DisbursementDate: '2025-08-25',
  } as any;

  const lich240 = () => Array.from({ length: 240 }, (_, i) => ({
    Id: i + 1, ContractId: 1, PeriodNumber: i + 1,
    DueDate: `${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-15`,
    PrincipalAmount: 0, InterestAmount: 0, TotalAmount: 0,
    IsPaid: i < 10,
  } as RepaymentSchedule));

  it('GHI NHẬN tiền trả trước hạn kể cả khi kỳ đã tất toán', () => {
    const goc = 3_800_000_000, kyHan = 240;
    const gocDeuMoiKy = roundPrincipalCore(goc / kyHan);

    const l = lich240();
    l[9] = { ...l[9], PrepaidPrincipalAmount: 900_000_000 };
    const r = recalculateSchedules(l, hopDongHM);

    expect(gocDeuMoiKy).toBeLessThan(900_000_000);
    expect(r[9].PrincipalAmount).toBe(900_000_000);
  });

  it('dư nợ GIẢM đúng bằng số tiền trả trước hạn', () => {
    const khongTraTruoc = recalculateSchedules(lich240(), hopDongHM);

    const l = lich240();
    l[9] = { ...l[9], PrepaidPrincipalAmount: 900_000_000 };
    const coTraTruoc = recalculateSchedules(l, hopDongHM);

    const duNoTruoc = computeOutstandingBalance(khongTraTruoc, hopDongHM);
    const duNoSau = computeOutstandingBalance(coTraTruoc, hopDongHM);

    // Gốc thường của kỳ đó đã được tiền trả trước bù nên khách chỉ nộp đúng số trả trước.
    expect(duNoTruoc - duNoSau).toBe(900_000_000 - roundPrincipalCore(3_800_000_000 / 240));
  });

  it('trả trước hạn làm GIẢM gốc phải trả các kỳ chưa đến hạn', () => {
    const khongTraTruoc = recalculateSchedules(lich240(), hopDongHM);
    const l = lich240();
    l[9] = { ...l[9], PrepaidPrincipalAmount: 900_000_000 };
    const coTraTruoc = recalculateSchedules(l, hopDongHM);

    expect(coTraTruoc[10].PrincipalAmount!).toBeLessThan(khongTraTruoc[10].PrincipalAmount!);
  });

  it('tổng gốc toàn bộ lịch vẫn bằng đúng số tiền vay', () => {
    const l = lich240();
    l[9] = { ...l[9], PrepaidPrincipalAmount: 900_000_000 };
    const r = recalculateSchedules(l, hopDongHM);
    expect(r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0)).toBe(3_800_000_000);
  });
});

describe('computeOutstandingBalance', () => {
  const hd = {
    Id: 1, CustomerId: 1, ContractNumber: 'A/GNN-01', ContractType: 0,
    LoanAmount: 100_000_000,
  } as any;

  const ky = (o: Partial<RepaymentSchedule>): RepaymentSchedule =>
    ({ Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: '2026-01-15',
       PrincipalAmount: 0, InterestAmount: 0, TotalAmount: 0, IsPaid: false, ...o } as RepaymentSchedule);

  it('trừ gốc của các kỳ đã thanh toán', () => {
    expect(computeOutstandingBalance(
      [ky({ IsPaid: true, PrincipalAmount: 30_000_000 }), ky({})], hd
    )).toBe(70_000_000);
  });

  it('trừ cả tiền trả trước hạn ghi trên kỳ CHƯA thanh toán', () => {
    expect(computeOutstandingBalance(
      [ky({ PrepaidPrincipalAmount: 20_000_000 })], hd
    )).toBe(80_000_000);
  });

  it('trừ cả phần thực thu trên kỳ chưa tất toán', () => {
    expect(computeOutstandingBalance(
      [ky({ ActualPaidPrincipal: 10_000_000, PrepaidPrincipalAmount: 5_000_000 })], hd
    )).toBe(85_000_000);
  });

  it('không âm khi đã trả vượt', () => {
    expect(computeOutstandingBalance(
      [ky({ IsPaid: true, PrincipalAmount: 150_000_000 })], hd
    )).toBe(0);
  });

  it('chưa có lịch thì lấy dư nợ trên hợp đồng', () => {
    expect(computeOutstandingBalance([], { ...hd, CurrentBalance: 77_000_000 })).toBe(77_000_000);
    expect(computeOutstandingBalance(undefined, hd)).toBe(100_000_000);
  });
});

describe('isBulletPrincipal — lựa chọn của banker quyết định', () => {
  it('mặc định là gốc cuối kỳ khi chưa chọn', () => {
    expect(isBulletPrincipal({} as any)).toBe(true);
  });

  it('chọn "Trả đều hàng tháng" thì KHÔNG phải bullet', () => {
    expect(isBulletPrincipal({ PrincipalRepaymentMethod: 'Trả đều hàng tháng' } as any)).toBe(false);
  });

  it('PHƯƠNG THỨC VAY không được đè lên lựa chọn trả gốc', () => {
    expect(isBulletPrincipal({
      LoanMethod: 'Hạn mức tín dụng',
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    } as any)).toBe(false);
  });
});

describe('computeOutstandingBalance', () => {
  const hd = { Id: 1, CustomerId: 1, ContractNumber: 'X', ContractType: 0, LoanAmount: 100_000_000 } as any;
  const ky = (o: Partial<RepaymentSchedule>) => ({
    Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: '2026-01-15',
    PrincipalAmount: 0, InterestAmount: 0, TotalAmount: 0, IsPaid: false, ...o,
  } as RepaymentSchedule);

  it('chưa có lịch thì lấy dư nợ trên hợp đồng', () => {
    expect(computeOutstandingBalance(undefined, { ...hd, CurrentBalance: 80_000_000 })).toBe(80_000_000);
    expect(computeOutstandingBalance([], hd)).toBe(100_000_000);
  });

  it('trừ gốc của các kỳ đã thanh toán', () => {
    expect(computeOutstandingBalance(
      [ky({ IsPaid: true, PrincipalAmount: 30_000_000 })], hd
    )).toBe(70_000_000);
  });

  it('TRỪ CẢ tiền trả trước hạn ghi trên kỳ chưa thanh toán', () => {
    expect(computeOutstandingBalance(
      [ky({ IsPaid: false, PrepaidPrincipalAmount: 20_000_000 })], hd
    )).toBe(80_000_000);
  });

  it('không bao giờ âm', () => {
    expect(computeOutstandingBalance(
      [ky({ IsPaid: true, PrincipalAmount: 500_000_000 })], hd
    )).toBe(0);
  });
});

describe('tách gốc phải trả, gốc đã trả và gốc trả trước hạn', () => {
  const hopDong = {
    Id: 1, CustomerId: 1, ContractNumber: 'PNAT.CN.01181023/GNN-02', ContractType: 1,
    LoanAmount: 550_000_000, InterestRate: 0.09,
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    DisbursementDate: '2023-10-19',
  } as any;

  const lich = (n = 120) => Array.from({ length: n }, (_, i) => ({
    Id: i + 1, ContractId: 1, PeriodNumber: i + 1,
    DueDate: `${2023 + Math.floor((i + 10) / 12)}-${String(((i + 10) % 12) + 1).padStart(2, '0')}-15`,
    PrincipalAmount: 0, InterestAmount: 0, TotalAmount: 0,
    IsPaid: i < 10,
  } as RepaymentSchedule));

  it('khách trả thiếu ở một kỳ thì GỐC PHẢI TRẢ của kỳ đó không đổi', () => {
    const l = lich();
    l[10] = { ...l[10], ActualPaidPrincipal: 2_592, IsPaid: false };
    const r = recalculateSchedules(l, hopDong);

    expect(r[10].PrincipalAmount).toBe(4_590_000);
    expect(r[10].ActualPaidPrincipal).toBe(2_592);
  });

  it('trả thiếu KHÔNG làm đổi gốc phải trả của các kỳ sau', () => {
    const l = lich();
    l[10] = { ...l[10], ActualPaidPrincipal: 2_592, IsPaid: false };
    const r = recalculateSchedules(l, hopDong);

    expect(r[11].PrincipalAmount).toBe(4_590_000);
    expect(r[50].PrincipalAmount).toBe(4_590_000);
  });

  it('BẤT BIẾN: tổng GỐC PHẢI TRẢ vẫn bằng số tiền vay dù có trả thiếu', () => {
    const l = lich();
    l[10] = { ...l[10], ActualPaidPrincipal: 2_592, IsPaid: false };
    l[11] = { ...l[11], ActualPaidPrincipal: 1_000_000, IsPaid: false };
    const r = recalculateSchedules(l, hopDong);

    expect(r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0)).toBe(550_000_000);
  });

  it('dư nợ tính theo GỐC ĐÃ TRẢ, không theo gốc phải trả', () => {
    const l = lich();
    l[10] = { ...l[10], ActualPaidPrincipal: 2_592, IsPaid: false };
    const r = recalculateSchedules(l, hopDong);

    const daTra = 10 * 4_590_000 + 2_592;
    expect(computeOutstandingBalance(r, hopDong)).toBe(550_000_000 - daTra);
  });

  it('gốc trả trước hạn thì GIẢM gốc phải trả các kỳ còn lại', () => {
    const l = lich();
    l[10] = { ...l[10], PrepaidPrincipalAmount: 100_000_000, ActualPaidPrincipal: 4_590_000, IsPaid: true };
    const r = recalculateSchedules(l, hopDong);

    expect(r[11].PrincipalAmount).toBeLessThan(4_590_000);
    expect(r.reduce((s, k) => s + (k.PrincipalAmount || 0), 0)).toBe(550_000_000);
  });

  it('kỳ đã tất toán mà không khai gốc đã trả thì lấy gốc phải trả', () => {
    const r = recalculateSchedules(lich(), hopDong);
    expect(computeOutstandingBalance(r, hopDong)).toBe(550_000_000 - 10 * 4_590_000);
  });

  it('tổng nghĩa vụ trả là gốc phải trả + lãi + lãi phạt, không phải số đã thu', () => {
    const l = lich();
    l[10] = { ...l[10], ActualPaidPrincipal: 2_592, IsPaid: false, OverdueInterestAmount: 1_168_166 };
    const r = recalculateSchedules(l, hopDong);

    expect(r[10].TotalAmount).toBe(
      (r[10].PrincipalAmount || 0) + (r[10].InterestAmount || 0) + 1_168_166
    );
  });
});

describe('tất toán thì hết nợ', () => {
  const hopDong = {
    Id: 1, CustomerId: 1, ContractNumber: 'HD/GNN-01', ContractType: 1,
    LoanAmount: 500_000_000, InterestRate: 0.09,
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    DisbursementDate: '2024-01-19',
  } as any;

  const lich = () => Array.from({ length: 120 }, (_, i) => ({
    Id: i + 1, ContractId: 1, PeriodNumber: i + 1,
    DueDate: `2024-${String((i % 12) + 1).padStart(2, '0')}-15`,
    PrincipalAmount: 4_170_000, InterestAmount: 0, TotalAmount: 0,
    IsPaid: i < 20,
  } as RepaymentSchedule));

  it('KUNN đã tất toán thì dư nợ bằng 0 dù lịch còn kỳ chưa trả', () => {
    const daTatToan = { ...hopDong, IsSettled: true };
    expect(computeOutstandingBalance(lich(), daTatToan)).toBe(0);
  });

  it('tất toán TRƯỚC HẠN: còn 100 kỳ chưa trả vẫn hết nợ', () => {
    const l = lich();
    expect(l.filter(k => !k.IsPaid).length).toBe(100);
    expect(computeOutstandingBalance(l, { ...hopDong, IsSettled: true })).toBe(0);
  });

  it('chưa tất toán thì vẫn tính theo gốc đã trả', () => {
    expect(computeOutstandingBalance(lich(), hopDong)).toBe(500_000_000 - 20 * 4_170_000);
  });

  it('không có lịch trả nợ mà đã tất toán thì cũng bằng 0', () => {
    expect(computeOutstandingBalance(undefined, { ...hopDong, CurrentBalance: 123_000_000, IsSettled: true })).toBe(0);
  });
});

describe('generateSchedule — ngày trong tháng giữ nguyên tới kỳ cuối', () => {
  it('không khai ngày đáo hạn thì kỳ cuối đi theo ngày khách chọn', () => {
    const s = generateSchedule(1, 960_000_000, 9.5, '2026-05-15', 120, false, '2026-05-05');
    expect(s.length).toBe(120);
    expect(s[118].DueDate).toBe('2036-03-15');
    expect(s[119].DueDate).toBe('2036-04-15');
    expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(960_000_000);
  });

  it('lịch 6 kỳ trả ngày 15 thì cả sáu kỳ đều ngày 15', () => {
    const s = generateSchedule(1, 100_000_000, 9, '2026-06-15', 6, true, '2026-05-05');
    expect(s.map(k => k.DueDate)).toEqual([
      '2026-06-15', '2026-07-15', '2026-08-15',
      '2026-09-15', '2026-10-15', '2026-11-15',
    ]);
  });

  it('lãi kỳ cuối tính theo đúng khoảng cách hai kỳ liền nhau', () => {
    const s = generateSchedule(1, 960_000_000, 9.5, '2026-05-15', 120, false, '2026-05-05');
    const cuoi = s[119];
    const truoc = s[118];
    expect(getDaysBetween(truoc.DueDate!, cuoi.DueDate!)).toBe(31);
    expect(cuoi.InterestAmount).toBe(Math.round((cuoi.PrincipalAmount || 0) * 0.095 * 31 / 365));
  });
});

describe('kỳ đầu không được rơi trước hoặc trùng ngày giải ngân', () => {
  it('dịch mốc trả nợ tới lần đầu tiên SAU ngày giải ngân', () => {
    const s = generateSchedule(1, 1_000_000_000, 9, '2026-04-15', 5, true, '2026-05-08');
    expect(s[0].DueDate).toBe('2026-05-15');
    expect(s.every(k => (k.DueDate || '') > '2026-05-08')).toBe(true);
  });

  it('mốc trả nợ trùng đúng ngày giải ngân cũng bị dịch sang kỳ sau', () => {
    const s = generateSchedule(1, 850_000_000, 8.5, '2025-02-17', 6, true, '2025-02-17');
    expect(s[0].DueDate).toBe('2025-03-17');
    expect(s[5].DueDate).toBe('2025-08-17');
  });

  it('kỳ 1 tính lãi theo số ngày thực tế từ ngày giải ngân, không phải 1 ngày', () => {
    const s = generateSchedule(1, 1_000_000_000, 9, '2026-04-15', 5, true, '2026-05-08');
    expect(getDaysBetween('2026-05-08', s[0].DueDate!)).toBe(7);
    expect(s[0].InterestAmount).toBe(Math.round(1_000_000_000 * 0.09 * 7 / 365));
  });

  it('mốc trả nợ vốn đã sau ngày giải ngân thì giữ nguyên', () => {
    const s = generateSchedule(1, 500_000_000, 9, '2026-06-15', 6, true, '2026-05-08');
    expect(s[0].DueDate).toBe('2026-06-15');
  });

  it('không khai ngày giải ngân thì không dịch gì', () => {
    const s = generateSchedule(1, 500_000_000, 9, '2026-04-15', 3, true);
    expect(s[0].DueDate).toBe('2026-04-15');
  });
});

describe('overdueDaysOfSchedule', () => {
  it('ưu tiên số ngày quá hạn banker đã ghi trên kỳ', () => {
    const s = { OverdueDays: 12, DueDate: '2026-01-01' } as RepaymentSchedule;
    expect(overdueDaysOfSchedule(s, '2026-08-05')).toBe(12);
  });

  it('suy từ ngày đến hạn khi kỳ chưa ghi số ngày', () => {
    const s = { OverdueDays: 0, DueDate: '2026-07-31' } as RepaymentSchedule;
    expect(overdueDaysOfSchedule(s, '2026-08-05')).toBe(5);
  });

  it('trả 0 khi chưa tới hạn', () => {
    const s = { DueDate: '2026-09-01' } as RepaymentSchedule;
    expect(overdueDaysOfSchedule(s, '2026-08-05')).toBe(0);
  });
});

describe('computeSchedulePenalty', () => {
  const s = {
    OverdueDays: 0,
    DueDate: '2026-07-06',
    PrincipalAmount: 100_000_000,
    InterestAmount: 900_000,
  } as RepaymentSchedule;

  it('phạt gốc bằng 150% lãi suất trong hạn tính theo số ngày thực tế', () => {
    const r = computeSchedulePenalty(s, 0.10, { asOfDateStr: '2026-08-05' });
    expect(r.overdueDays).toBe(30);
    expect(r.principalPenaltyRate).toBeCloseTo(0.15, 10);
    expect(r.principalPenalty).toBe(Math.round(100_000_000 * 0.15 * (30 / 365)));
  });

  it('phạt lãi chậm trả theo mức 10%/năm', () => {
    const r = computeSchedulePenalty(s, 0.10, { asOfDateStr: '2026-08-05' });
    expect(r.interestPenalty).toBe(Math.round(900_000 * 0.10 * (30 / 365)));
    expect(r.total).toBe(r.principalPenalty + r.interestPenalty);
  });

  it('nhận số ngày quá hạn truyền tay để dùng cho ô nhập trên modal', () => {
    const r = computeSchedulePenalty(s, 0.10, { overdueDays: 45 });
    expect(r.overdueDays).toBe(45);
    expect(r.principalPenalty).toBe(Math.round(100_000_000 * 0.15 * (45 / 365)));
  });

  it('không phạt khi chưa quá hạn', () => {
    const r = computeSchedulePenalty(
      { ...s, DueDate: '2026-09-01' } as RepaymentSchedule,
      0.10,
      { asOfDateStr: '2026-08-05' }
    );
    expect(r).toEqual({
      overdueDays: 0,
      principalPenaltyRate: 0,
      principalPenalty: 0,
      interestPenalty: 0,
      total: 0,
    });
  });

  it('lãi suất 0 không sinh tiền phạt gốc nhưng vẫn phạt lãi chậm trả', () => {
    const r = computeSchedulePenalty(s, 0, { overdueDays: 30 });
    expect(r.principalPenalty).toBe(0);
    expect(r.interestPenalty).toBe(Math.round(900_000 * 0.10 * (30 / 365)));
  });
});

describe('redateSchedules — đường SỬA KUNN đã có lịch', () => {
  const kunn = (n: number): RepaymentSchedule[] =>
    Array.from({ length: n }, (_, i) => ({
      Id: 900 + i,
      ContractId: 1051,
      PeriodNumber: i + 1,
      DueDate: '2026-04-15',
      PrincipalAmount: 0,
      InterestAmount: 0,
      IsPaid: false,
    } as RepaymentSchedule));

  it('kỳ 1 không được rơi trước ngày giải ngân khi khai lại ngày cho lịch cũ', () => {
    const r = redateSchedules(kunn(5), '2026-04-15', '2026-05-08');
    expect(r[0].DueDate).toBe('2026-05-15');
    expect(r.every(s => (s.DueDate || '') > '2026-05-08')).toBe(true);
  });

  it('cho ra đúng dãy ngày mà generateSchedule sinh cho cùng đầu vào', () => {
    const sinhMoi = generateSchedule(1051, 1_000_000_000, 9, '2026-04-15', 5, true, '2026-05-08');
    const khaiLai = redateSchedules(kunn(5), '2026-04-15', '2026-05-08');
    expect(khaiLai.map(s => s.DueDate)).toEqual(sinhMoi.map(s => s.DueDate));
  });

  it('giữ nguyên ngày trong tháng khách đã chọn, chỉ dịch tháng', () => {
    const r = redateSchedules(kunn(3), '2026-05-28', '2026-05-10');
    expect(r.map(s => s.DueDate)).toEqual(['2026-05-28', '2026-06-28', '2026-07-28']);
  });

  it('kẹp ngày 31 về ngày cuối tháng ngắn', () => {
    const r = redateSchedules(kunn(4), '2026-01-31', '2026-01-05');
    expect(r.map(s => s.DueDate)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });

  it('khai lại mốc trả nợ thì mọi kỳ giữ nguyên ngày trong tháng', () => {
    const r = redateSchedules(kunn(5), '2026-05-15', '2026-05-08');
    expect(r.map(x => x.DueDate)).toEqual([
      '2026-05-15', '2026-06-15', '2026-07-15', '2026-08-15', '2026-09-15',
    ]);
  });

  it('không đổi số kỳ và giữ nguyên mọi trường khác của kỳ', () => {
    const goc = kunn(3);
    goc[1].IsPaid = true;
    goc[1].Note = 'đã thu';
    const r = redateSchedules(goc, '2026-05-15', '2026-05-08');
    expect(r).toHaveLength(3);
    expect(r[1].IsPaid).toBe(true);
    expect(r[1].Note).toBe('đã thu');
    expect(r[1].Id).toBe(901);
  });

  it('trả về mảng rỗng khi không có kỳ nào', () => {
    expect(redateSchedules([], '2026-05-15', '2026-05-08')).toEqual([]);
  });
});

describe('buildDueDateSequence — nguồn duy nhất sinh dãy ngày đến hạn', () => {
  it('sinh dãy theo tháng, giữ nguyên ngày trong tháng', () => {
    expect(buildDueDateSequence('2026-05-15', 3, '2026-05-08'))
      .toEqual(['2026-05-15', '2026-06-15', '2026-07-15']);
  });

  it('dịch mốc lên tới lần đầu tiên SAU ngày giải ngân', () => {
    expect(buildDueDateSequence('2026-04-15', 2, '2026-05-08'))
      .toEqual(['2026-05-15', '2026-06-15']);
  });

  it('mốc trùng đúng ngày giải ngân cũng bị dịch sang tháng sau', () => {
    expect(buildDueDateSequence('2026-05-08', 1, '2026-05-08')).toEqual(['2026-06-08']);
  });

  it('không dịch gì khi hợp đồng chưa khai ngày giải ngân', () => {
    expect(buildDueDateSequence('2026-04-15', 2)).toEqual(['2026-04-15', '2026-05-15']);
  });

  it('vắt qua năm đúng', () => {
    expect(buildDueDateSequence('2026-11-15', 3, '2026-11-01'))
      .toEqual(['2026-11-15', '2026-12-15', '2027-01-15']);
  });

  it('ngày đáo hạn KUNN không được phép đổi ngày kỳ nào', () => {
    expect(buildDueDateSequence('2026-05-15', 3, '2026-05-08'))
      .toEqual(['2026-05-15', '2026-06-15', '2026-07-15']);
  });

  it('trả mảng rỗng khi số kỳ không dương', () => {
    expect(buildDueDateSequence('2026-05-15', 0, '2026-05-08')).toEqual([]);
    expect(buildDueDateSequence('2026-05-15', null, '2026-05-08')).toEqual([]);
  });
});

describe('không ghi đè kỳ ĐÃ THU', () => {
  const lich = (n: number, paidUpTo: number): RepaymentSchedule[] =>
    Array.from({ length: n }, (_, i) => ({
      Id: 900 + i,
      ContractId: 77,
      PeriodNumber: i + 1,
      DueDate: `2026-0${i + 1}-15`,
      PrincipalAmount: 10_000_000,
      InterestAmount: 500_000 + i,
      IsPaid: i < paidUpTo,
    } as RepaymentSchedule));

  it('redateSchedules giữ nguyên ngày đến hạn của kỳ đã thu', () => {
    const goc = lich(5, 2);
    const r = redateSchedules(goc, '2026-06-20', '2026-05-10');
    expect(r[0].DueDate).toBe('2026-01-15');
    expect(r[1].DueDate).toBe('2026-02-15');
    expect(r[2].DueDate).not.toBe('2026-03-15');
    expect(r[3].DueDate).not.toBe('2026-04-15');
  });

  it('kỳ chưa thu vẫn nhận mốc mới theo đúng dãy dùng chung', () => {
    const r = redateSchedules(lich(5, 2), '2026-06-20', '2026-05-10');
    const day = r.filter(s => !s.IsPaid).map(s => s.DueDate);
    expect(day).toEqual(['2026-08-20', '2026-09-20', '2026-10-20']);
  });

  it('mọi kỳ đã thu thì không đổi gì', () => {
    const goc = lich(3, 3);
    const r = redateSchedules(goc, '2026-09-01', '2026-05-10');
    expect(r.map(s => s.DueDate)).toEqual(goc.map(s => s.DueDate));
  });

  it('recalculateSchedules giữ nguyên tiền lãi của kỳ đã thu', () => {
    const goc = lich(4, 2);
    const hd = {
      Id: 77, LoanAmount: 40_000_000, InterestRate: 0.1,
      DisbursementDate: '2025-12-20', PrincipalRepaymentMethod: 'Gốc trả đều',
    } as LoanContract;
    const r = recalculateSchedules(goc, hd);
    expect(r[0].InterestAmount).toBe(500_000);
    expect(r[1].InterestAmount).toBe(500_001);
    expect(r[2].InterestAmount).not.toBe(500_002);
  });

  it('kỳ đã thu vẫn hấp thu tiền trả trước hạn vào gốc, không bị đóng băng cả dòng', () => {
    const goc = lich(4, 2);
    goc[1].PrepaidPrincipalAmount = 5_000_000;
    const hd = {
      Id: 77, LoanAmount: 40_000_000, InterestRate: 0.1,
      DisbursementDate: '2025-12-20', PrincipalRepaymentMethod: 'Gốc trả đều',
    } as LoanContract;
    const r = recalculateSchedules(goc, hd);
    expect(r[1].PrincipalAmount).toBe(10_000_000);
    expect(r[1].PrepaidPrincipalAmount).toBe(5_000_000);
    expect(r[1].InterestAmount).toBe(500_001);
  });
});

describe('tiền trả trước hạn ghi vào cột riêng, không nhét trong Note', () => {
  const sinh = () => generateSchedule(
    1, 100_000_000, 10, '2026-02-15', 12, false, '2026-01-15',
    undefined, 0, 20_000_000, 4, 'reduce_monthly'
  );

  it('ghi số tiền vào PrepaidPrincipalAmount', () => {
    const s = sinh();
    expect(s[3].PrepaidPrincipalAmount).toBe(20_000_000);
  });

  it('không kỳ nào còn chuỗi TRẢ TRƯỚC HẠN trong Note', () => {
    expect(sinh().some(k => (k.Note || '').includes('TRẢ TRƯỚC HẠN'))).toBe(false);
  });

  it('kỳ không trả trước hạn thì cột đó bằng 0, không phải null', () => {
    const s = sinh();
    expect(s[0].PrepaidPrincipalAmount).toBe(0);
    expect(s[4].PrepaidPrincipalAmount).toBe(0);
  });

  it('BẤT BIẾN vẫn giữ: tổng gốc bằng đúng số tiền vay', () => {
    expect(sinh().reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(100_000_000);
  });

  it('recalculateSchedules đọc lại tiền trả trước từ cột và áp quy tắc bù kỳ kế tiếp', () => {
    const sinhMoi = sinh() as RepaymentSchedule[];
    const hd = {
      Id: 1, LoanAmount: 100_000_000, InterestRate: 0.1,
      DisbursementDate: '2026-01-15', PrincipalRepaymentMethod: 'Gốc trả đều',
    } as LoanContract;
    const lai = recalculateSchedules(sinhMoi, hd);
    expect(lai[3].PrincipalAmount).toBe(20_000_000);
    expect(lai.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(100_000_000);
  });
});

describe('schedulePaymentStatus — kỳ chỉ xong khi thu ĐỦ nghĩa vụ', () => {
  const ky = (o: Partial<RepaymentSchedule>): RepaymentSchedule => ({
    Id: 1, ContractId: 1, PeriodNumber: 1, DueDate: '2025-06-15',
    PrincipalAmount: 5_420_000, InterestAmount: 3_827_218, TotalAmount: 0,
    IsPaid: false, ...o,
  } as RepaymentSchedule);

  it('chưa thu gì', () => {
    const r = schedulePaymentStatus(ky({}));
    expect(r.status).toBe('chua_thu');
    expect(r.collected).toBe(0);
    expect(r.shortfall).toBe(9_247_218);
  });

  it('đủ gốc nhưng thiếu lãi thì KHÔNG xong — ca PHẠM TẤN KIỆT kỳ 17', () => {
    const r = schedulePaymentStatus(ky({
      IsPaid: true, OverdueInterestAmount: 17_819,
      ActualPaidPrincipal: 5_420_000, ActualPaidInterest: 358_140,
    }));
    expect(r.status).toBe('thu_mot_phan');
    expect(r.shortfall).toBe(3_486_897);
  });

  it('mới thu một phần gốc thì KHÔNG xong — ca PHẠM TẤN KIỆT kỳ 18', () => {
    const r = schedulePaymentStatus(ky({
      IsPaid: true, PrincipalAmount: 5_420_000, InterestAmount: 3_668_121,
      OverdueInterestAmount: 668_219, ActualPaidPrincipal: 1_911, ActualPaidInterest: 0,
    }));
    expect(r.status).toBe('thu_mot_phan');
    expect(r.shortfall).toBe(9_754_429);
  });

  it('thu một phần gốc một phần lãi thì KHÔNG xong', () => {
    const r = schedulePaymentStatus(ky({
      ActualPaidPrincipal: 2_000_000, ActualPaidInterest: 1_000_000,
    }));
    expect(r.status).toBe('thu_mot_phan');
  });

  it('thu đủ cả gốc lãi phạt mới xong', () => {
    const r = schedulePaymentStatus(ky({
      OverdueInterestAmount: 17_819,
      ActualPaidPrincipal: 5_420_000, ActualPaidInterest: 3_845_037,
    }));
    expect(r.status).toBe('da_thu_du');
    expect(r.shortfall).toBe(0);
  });

  it('đủ gốc và lãi mà chưa đóng phạt thì vẫn chưa xong', () => {
    const r = schedulePaymentStatus(ky({
      OverdueInterestAmount: 17_819,
      ActualPaidPrincipal: 5_420_000, ActualPaidInterest: 3_827_218,
    }));
    expect(r.status).toBe('thu_mot_phan');
    expect(r.shortfall).toBe(17_819);
  });

  it('QUY ƯỚC CŨ: IsPaid kèm hai cột khai tay bỏ trống là đã trả đủ theo lịch', () => {
    const r = schedulePaymentStatus(ky({ IsPaid: true }));
    expect(r.status).toBe('da_thu_du');
    expect(r.shortfall).toBe(0);
  });

  it('quy ước cũ vẫn đúng khi kỳ có trả trước hạn — ca LÊ VĂN HẬU, không được báo thiếu', () => {
    const r = schedulePaymentStatus(ky({
      IsPaid: true, PrincipalAmount: 900_470_000, InterestAmount: 20_843_138,
      PrepaidPrincipalAmount: 888_000_000,
    }));
    expect(r.status).toBe('da_thu_du');
    expect(r.shortfall).toBe(0);
  });

  it('trả trước hạn KHÔNG bị trừ hai lần: gốc đã thu cộng cả phần trả trước', () => {
    const r = schedulePaymentStatus(ky({
      PrincipalAmount: 900_470_000, InterestAmount: 20_843_138,
      PrepaidPrincipalAmount: 888_000_000, ActualPaidPrincipal: 12_470_000,
      ActualPaidInterest: 20_843_138,
    }));
    expect(r.collectedPrincipal).toBe(900_470_000);
    expect(r.status).toBe('da_thu_du');
  });

  it('thu thừa vẫn tính là xong, không âm', () => {
    const r = schedulePaymentStatus(ky({
      ActualPaidPrincipal: 6_000_000, ActualPaidInterest: 4_000_000,
    }));
    expect(r.status).toBe('da_thu_du');
    expect(r.shortfall).toBe(0);
  });
});

describe('kỳ thu một phần vẫn bị đếm quá hạn và tính phạt', () => {
  const kyThieu = {
    Id: 1, ContractId: 1, PeriodNumber: 17, DueDate: '2025-06-15',
    PrincipalAmount: 5_420_000, InterestAmount: 3_827_218, TotalAmount: 0,
    OverdueInterestAmount: 17_819, IsPaid: true,
    ActualPaidPrincipal: 5_420_000, ActualPaidInterest: 358_140,
  } as RepaymentSchedule;

  it('getAutoDebtGroupInfo KHÔNG bỏ qua kỳ mới thu một phần dù đã tích IsPaid', () => {
    const r = getAutoDebtGroupInfo([kyThieu], '2026-08-05');
    expect(r.maxOverdueDays).toBeGreaterThan(360);
    expect(r.debtGroup).toBe(5);
  });

  it('kỳ thu ĐỦ thì vẫn được bỏ qua như trước', () => {
    const kyDu = {
      ...kyThieu, ActualPaidInterest: 3_845_037,
    } as RepaymentSchedule;
    const r = getAutoDebtGroupInfo([kyDu], '2026-08-05');
    expect(r.maxOverdueDays).toBe(0);
    expect(r.debtGroup).toBe(1);
  });

  it('kỳ theo quy ước cũ vẫn được bỏ qua — không làm 831 kỳ đã thu thành quá hạn', () => {
    const kyCu = {
      ...kyThieu, ActualPaidPrincipal: 0, ActualPaidInterest: 0,
    } as RepaymentSchedule;
    const r = getAutoDebtGroupInfo([kyCu], '2026-08-05');
    expect(r.maxOverdueDays).toBe(0);
  });

  it('overdueDaysOfSchedule vẫn đếm ngày cho kỳ thu một phần', () => {
    expect(overdueDaysOfSchedule(kyThieu, '2026-08-05')).toBeGreaterThan(360);
  });
});


describe('kỳ cuối bám ngày đáo hạn — chốt chặn cho cả hai loại vay', () => {

  it('đáo hạn TRƯỚC kỳ due tháng cuối: kỳ cuối rút về ngày đáo hạn', () => {
    expect(buildDueDateSequence('2026-06-15', 6, '2026-05-05', '2026-11-05'))
      .toEqual([
        '2026-06-15', '2026-07-15', '2026-08-15',
        '2026-09-15', '2026-10-15', '2026-11-05',
      ]);
  });

  it('đáo hạn SAU kỳ due tháng cuối: đóng kỳ due cuối rồi mở thêm kỳ tới ngày đáo hạn', () => {
    expect(buildDueDateSequence('2026-05-15', 6, '2026-05-05', '2026-11-05'))
      .toEqual([
        '2026-05-15', '2026-06-15', '2026-07-15', '2026-08-15',
        '2026-09-15', '2026-10-15', '2026-11-05',
      ]);
  });

  it('đáo hạn TRÙNG kỳ due tháng cuối thì không đổi gì', () => {
    expect(buildDueDateSequence('2026-05-15', 6, '2026-05-05', '2026-10-15'))
      .toEqual([
        '2026-05-15', '2026-06-15', '2026-07-15',
        '2026-08-15', '2026-09-15', '2026-10-15',
      ]);
  });

  it('không khai ngày đáo hạn thì giữ nguyên dãy theo tháng', () => {
    expect(buildDueDateSequence('2026-05-15', 3, '2026-05-05', null))
      .toEqual(['2026-05-15', '2026-06-15', '2026-07-15']);
  });

  it('sinh lại lịch cho dãy đã có kỳ phụ thì không trôi thêm kỳ nữa', () => {
    const lan1 = buildDueDateSequence('2026-05-15', 6, '2026-05-05', '2026-11-05');
    const lan2 = buildDueDateSequence('2026-05-15', lan1.length, '2026-05-05', '2026-11-05');
    expect(lan2).toEqual(lan1);
  });

  it('kỳ phụ chỉ thu lãi từ kỳ due cuối tới ngày đáo hạn, gốc dồn vào kỳ đó', () => {
    const s = generateSchedule(
      1, 1_000_000_000, 9, '2026-05-15', 6, true, '2026-05-05',
      undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
      '2026-11-05'
    );
    expect(s.length).toBe(7);
    expect(s[6].DueDate).toBe('2026-11-05');
    expect(s[5].PrincipalAmount).toBe(0);
    expect(s[6].PrincipalAmount).toBe(1_000_000_000);
    expect(s[6].InterestAmount).toBe(Math.round(1_000_000_000 * 0.09 * 21 / 365));
    expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(1_000_000_000);
  });

  it('đáo hạn tới trước thì lãi kỳ cuối tính tới đúng ngày đáo hạn', () => {
    const s = generateSchedule(
      1, 1_000_000_000, 9, '2026-06-15', 6, true, '2026-05-05',
      undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
      '2026-11-05'
    );
    expect(s.length).toBe(6);
    expect(s[5].DueDate).toBe('2026-11-05');
    expect(s[5].PrincipalAmount).toBe(1_000_000_000);
    expect(s[5].InterestAmount).toBe(Math.round(1_000_000_000 * 0.09 * 21 / 365));
    expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(1_000_000_000);
  });

  it('redateSchedules giữ ngày đáo hạn ở kỳ cuối', () => {
    const goc = Array.from({ length: 7 }, (_, i) => ({
      Id: 500 + i, ContractId: 9, PeriodNumber: i + 1,
      DueDate: '2026-01-01', PrincipalAmount: 0, InterestAmount: 0, IsPaid: false,
    })) as any;
    const r = redateSchedules(goc, '2026-05-15', '2026-05-05', '2026-11-05');
    expect(r[5].DueDate).toBe('2026-10-15');
    expect(r[6].DueDate).toBe('2026-11-05');
  });
});

describe('chốt chặn ngày đáo hạn cho vay từng lần', () => {
  it('đáo hạn SAU kỳ due cuối mà gốc đã trả hết thì KHÔNG mở kỳ rỗng', () => {
    const s = generateSchedule(
      1, 960_000_000, 9.5, '2026-05-15', 120, false, '2026-05-05',
      undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
      '2036-05-05'
    );
    expect(s.length).toBe(120);
    expect(s[119].DueDate).toBe('2036-04-15');
    expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(960_000_000);
  });

  it('gốc trả đều làm tròn LÊN nên không bao giờ còn gốc rớt lại sau kỳ due cuối', () => {
    for (const von of [960_000_000, 1_000_000_000, 777_777_777]) {
      const s = generateSchedule(
        1, von, 9.5, '2026-05-15', 120, false, '2026-05-05',
        undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
        '2036-05-05'
      );
      expect(s[s.length - 1].DueDate! <= '2036-04-15').toBe(true);
      expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(von);
    }
  });

  it('đáo hạn TRƯỚC kỳ due cuối: kỳ cuối rút về ngày đáo hạn, dư nợ vẫn về 0', () => {
    const s = generateSchedule(
      1, 960_000_000, 9.5, '2026-06-15', 120, false, '2026-05-05',
      undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
      '2036-05-05'
    );
    expect(s.length).toBe(120);
    expect(s[118].DueDate).toBe('2036-04-15');
    expect(s[119].DueDate).toBe('2036-05-05');
    expect(s.reduce((a, k) => a + (k.PrincipalAmount || 0), 0)).toBe(960_000_000);
  });

  it('kỳ cuối rút về đáo hạn thì lãi tính theo số ngày lẻ thực tế', () => {
    const s = generateSchedule(
      1, 960_000_000, 9.5, '2026-06-15', 120, false, '2026-05-05',
      undefined, 0, 0, 0, 'reduce_monthly', undefined, undefined,
      '2036-05-05'
    );
    const cuoi = s[119];
    const truoc = s[118];
    const duNoDauKy = 960_000_000 - s.slice(0, 119).reduce((a, k) => a + (k.PrincipalAmount || 0), 0);
    expect(getDaysBetween(truoc.DueDate!, cuoi.DueDate!)).toBe(20);
    expect(cuoi.InterestAmount).toBe(Math.round(duNoDauKy * 0.095 * 20 / 365));
    expect(cuoi.PrincipalAmount).toBe(duNoDauKy);
  });
});

describe('maturityDateOf — nguồn ngày đáo hạn', () => {
  it('ưu tiên KunnDueDate đã khai', () => {
    expect(maturityDateOf({ KunnDueDate: '2026-11-05', KunnTenor: '6 tháng', DisbursementDate: '2026-05-05' } as any))
      .toBe('2026-11-05');
  });

  it('chưa khai thì suy từ ngày giải ngân + kỳ hạn KUNN', () => {
    expect(maturityDateOf({ KunnTenor: '6 tháng', DisbursementDate: '2026-05-05' } as any))
      .toBe('2026-11-05');
  });

  it('không có kỳ hạn KUNN thì dùng kỳ hạn khoản vay', () => {
    expect(maturityDateOf({ LoanTenorMonths: 120, DisbursementDate: '2026-05-05' } as any))
      .toBe('2036-05-05');
  });

  it('KHÔNG bao giờ lấy ngày hết hiệu lực HĐTD làm ngày đáo hạn', () => {
    expect(maturityDateOf({ ContractEndDate: '2027-06-30' } as any)).toBe(null);
  });

  it('thiếu dữ liệu thì trả null chứ không đoán', () => {
    expect(maturityDateOf(null)).toBe(null);
    expect(maturityDateOf({ KunnTenor: '6 tháng' } as any)).toBe(null);
  });
});

describe('applyMaturityToDueDates — phép biến đổi thuần', () => {
  it('luỹ đẳng: chạy lại trên kết quả cũ ra đúng kết quả cũ', () => {
    const goc = ['2026-05-15', '2026-06-15', '2026-07-15'];
    const lan1 = applyMaturityToDueDates(goc, '2026-08-05');
    expect(applyMaturityToDueDates(lan1, '2026-08-05')).toEqual(lan1);
  });

  it('đáo hạn trước cả kỳ đầu thì chỉ còn một kỳ duy nhất', () => {
    expect(applyMaturityToDueDates(['2026-05-15', '2026-06-15'], '2026-05-01'))
      .toEqual(['2026-05-01']);
  });

  it('ngày đáo hạn rỗng hoặc sai định dạng thì trả nguyên dãy', () => {
    const goc = ['2026-05-15', '2026-06-15'];
    expect(applyMaturityToDueDates(goc, '')).toEqual(goc);
    expect(applyMaturityToDueDates(goc, 'không phải ngày')).toEqual(goc);
    expect(applyMaturityToDueDates(goc, null)).toEqual(goc);
  });
});

describe('outstandingOf — một định nghĩa dư nợ cho mọi màn hình', () => {
  const hd = (over: Record<string, unknown> = {}) =>
    ({ LoanAmount: 1_000_000_000, CurrentBalance: 900_000_000, ...over }) as never;

  it('tất toán thì bằng 0 bất kể số liệu khác', () => {
    expect(outstandingOf(hd({ IsSettled: true }), 0)).toBe(0);
    expect(outstandingOf(hd({ IsSettled: true }), null)).toBe(0);
  });

  it('biết gốc đã thu thì lấy số tiền vay trừ đi, KHÔNG đọc CurrentBalance', () => {
    expect(outstandingOf(hd(), 250_000_000)).toBe(750_000_000);
  });

  it('gốc đã thu bằng 0 vẫn là con số hợp lệ, không rơi về CurrentBalance', () => {
    expect(outstandingOf(hd(), 0)).toBe(1_000_000_000);
  });

  it('chưa biết gốc đã thu thì mới lùi về CurrentBalance', () => {
    expect(outstandingOf(hd(), null)).toBe(900_000_000);
    expect(outstandingOf(hd(), undefined)).toBe(900_000_000);
  });

  it('không có cả CurrentBalance thì lùi tiếp về số tiền vay', () => {
    expect(outstandingOf(hd({ CurrentBalance: null }), null)).toBe(1_000_000_000);
  });

  it('thu quá số tiền vay thì kẹp ở 0, không trả số âm', () => {
    expect(outstandingOf(hd(), 1_500_000_000)).toBe(0);
  });

  it('số tiền vay để trống thì lùi về CurrentBalance, không lấy mức cấp HĐTD', () => {
    expect(outstandingOf(hd({ LoanAmount: 0, CurrentBalance: 830_000_000, ContractAmount: 5_000_000_000 }), 6_920_000))
      .toBe(823_080_000);
  });

  it('computeOutstandingBalance đi qua đúng hàm này', () => {
    const lich = [
      { IsPaid: true, PrincipalAmount: 100_000_000 },
      { IsPaid: false, PrincipalAmount: 100_000_000 },
    ] as never;
    expect(_cob(lich, hd())).toBe(outstandingOf(hd(), 100_000_000));
  });
});

describe('thu nhanh một kỳ đúng lịch', () => {
  const ky = (over: Record<string, unknown> = {}) => ({
    Id: 5, ContractId: 9, PeriodNumber: 3, DueDate: '2026-09-15',
    PrincipalAmount: 10_000_000, InterestAmount: 2_000_000, IsPaid: false,
    ...over,
  }) as never;

  it('cho phép khi chưa tới hạn và chưa có gì khai tay', () => {
    expect(canQuickSettle(ky(), '2026-09-10').ok).toBe(true);
    expect(canQuickSettle(ky(), '2026-09-15').ok).toBe(true);
  });

  it('CHẶN khi đã quá hạn — lãi phạt phải do người quyết', () => {
    const r = canQuickSettle(ky(), '2026-09-16');
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('quá hạn');
  });

  it('CHẶN khi kỳ có khai trả trước hạn', () => {
    expect(canQuickSettle(ky({ PrepaidPrincipalAmount: 5_000_000 }), '2026-09-10').ok).toBe(false);
  });

  it('CHẶN khi kỳ đã khai số thu thật', () => {
    expect(canQuickSettle(ky({ ActualPaidPrincipal: 1 }), '2026-09-10').ok).toBe(false);
    expect(canQuickSettle(ky({ ActualPaidInterest: 1 }), '2026-09-10').ok).toBe(false);
  });

  it('CHẶN khi kỳ đã thu rồi', () => {
    expect(canQuickSettle(ky({ IsPaid: true }), '2026-09-10').ok).toBe(false);
  });

  it('ghi nhận: đánh dấu đã thu, không phạt, tổng đúng gốc cộng lãi', () => {
    const r = markSchedulePaidOnTime(ky(), '2026-09-12');
    expect(r.IsPaid).toBe(true);
    expect(r.PaymentDate).toBe('2026-09-12');
    expect(r.OverdueDays).toBe(0);
    expect(r.OverdueInterestAmount).toBe(0);
    expect(r.TotalAmount).toBe(12_000_000);
  });

  it('KHÔNG tự khai số thu thật, để nhánh "đã thu đủ theo lịch" tự tính', () => {
    const r = markSchedulePaidOnTime(ky(), '2026-09-12');
    expect(r.ActualPaidPrincipal ?? null).toBe(null);
    expect(r.ActualPaidInterest ?? null).toBe(null);
    expect(paidPrincipalOf(r)).toBe(10_000_000);
  });

  it('kỳ chỉ có lãi thì gốc đã thu vẫn là 0', () => {
    const r = markSchedulePaidOnTime(ky({ PrincipalAmount: 0 }), '2026-09-12');
    expect(paidPrincipalOf(r)).toBe(0);
    expect(r.TotalAmount).toBe(2_000_000);
  });
});

describe('kunnPrincipal — số tiền vay của KUNN không bao giờ là mức cấp HĐTD', () => {
  it('có LoanAmount thì lấy LoanAmount', () => {
    expect(kunnPrincipal({ LoanAmount: 500_000_000, ContractAmount: 5_000_000_000 } as any))
      .toBe(500_000_000);
  });

  it('LoanAmount rỗng thì lùi về CurrentBalance, KHÔNG lấy ContractAmount', () => {
    expect(kunnPrincipal({ LoanAmount: null, CurrentBalance: 300_000_000, ContractAmount: 5_000_000_000 } as any))
      .toBe(300_000_000);
  });

  it('LoanAmount bằng 0 cũng không được rơi vào mức cấp HĐTD', () => {
    expect(kunnPrincipal({ LoanAmount: 0, CurrentBalance: 0, ContractAmount: 5_000_000_000 } as any))
      .toBe(0);
  });

  it('không khai gì thì bằng 0, không phải hạn mức', () => {
    expect(kunnPrincipal({ ContractAmount: 5_000_000_000 } as any)).toBe(0);
  });

  it('số âm không được lọt xuống công thức tiền', () => {
    expect(kunnPrincipal({ LoanAmount: -1_000_000 } as any)).toBe(0);
  });
});

describe('ân hạn gốc >= tổng số kỳ vẫn thu đủ gốc ở kỳ cuối (#8)', () => {
  it('generateSchedule thu hết gốc ở kỳ cuối khi principalGraceMonths >= periods', () => {
    const rows = generateSchedule(
      1,
      120_000_000,
      0.08,
      '2026-02-15',
      3,
      false,
      '2026-01-15',
      undefined,
      3,
    );
    expect(rows.map(r => r.PrincipalAmount)).toEqual([0, 0, 120_000_000]);
    expect(rows.reduce((sum, r) => sum + (r.PrincipalAmount ?? 0), 0)).toBe(120_000_000);
  });

  it('recalculateSchedules thu hết gốc ở kỳ cuối khi PrincipalGracePeriodMonths >= totalPeriods', () => {
    const contract = {
      Id: 1,
      LoanAmount: 120_000_000,
      DisbursementDate: '2026-01-15',
      RepaymentStartDate: '2026-02-15',
      InterestRate: 0.08,
      PrincipalGracePeriodMonths: 6,
      PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    } as LoanContract;
    const base = generateSchedule(
      1,
      120_000_000,
      0.08,
      '2026-02-15',
      3,
      false,
      '2026-01-15',
    ).map((r, i) => ({ ...r, Id: i + 1, ContractId: 1 } as RepaymentSchedule));
    const rows = recalculateSchedules(base, contract);
    expect(rows.map(r => r.PrincipalAmount)).toEqual([0, 0, 120_000_000]);
    expect(rows.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);
  });
});

describe('B1 — lãi kỳ tương lai chưa trả giảm theo dư nợ lịch, không đội lãi phẳng', () => {
  const baseContract = {
    Id: 1,
    CustomerId: 1,
    ContractNumber: 'HD-B1/GNN-01',
    ContractType: 1,
    LoanAmount: 120_000_000,
    InterestRate: 0.1,
    PrincipalRepaymentMethod: 'Trả đều hàng tháng',
    DisbursementDate: '2026-01-15',
    RepaymentStartDate: '2026-02-15',
    RateHistory: [{ id: '1', effectiveDate: '2026-03-15', ratePercent: 12 }],
  } as LoanContract;

  const dueDates = ['2026-02-15', '2026-03-15', '2026-04-15', '2026-05-15', '2026-06-15', '2026-07-15'];

  const makeSchedules = (): RepaymentSchedule[] =>
    dueDates.map((dueDate, idx) => ({
      Id: idx + 1,
      ContractId: 1,
      PeriodNumber: idx + 1,
      DueDate: dueDate,
      PrincipalAmount: 20_000_000,
      InterestAmount: idx === 0 ? 1_019_178 : 500_000,
      TotalAmount: 20_000_000 + (idx === 0 ? 1_019_178 : 500_000),
      IsPaid: idx === 0,
      ActualPaidPrincipal: idx === 0 ? 20_000_000 : 0,
      ActualPaidInterest: idx === 0 ? 1_019_178 : 0,
    } as RepaymentSchedule));

  const expectedDecliningInterests = [
    1_019_178,
    Math.round(100_000_000 * 0.10 * 28 / 365),
    Math.round(80_000_000 * 0.12 * 31 / 365),
    Math.round(60_000_000 * 0.12 * 30 / 365),
    Math.round(40_000_000 * 0.12 * 31 / 365),
    Math.round(20_000_000 * 0.12 * 30 / 365),
  ];

  it('recalculateSchedules giảm dư nợ theo gốc lịch cho kỳ chưa có bản ghi thu sau khi thu kỳ 1 và đổi lãi suất', () => {
    const rows = recalculateSchedules(makeSchedules(), baseContract, '2026-02-20');

    expect(rows.map(r => r.InterestAmount)).toEqual(expectedDecliningInterests);
    expect(rows.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);

    const dailyRateFromPeriod3 = rows.slice(2).map((r, idx) => {
      const prev = rows[idx + 1].DueDate;
      return r.InterestAmount / getDaysBetween(prev, r.DueDate);
    });
    for (let i = 1; i < dailyRateFromPeriod3.length; i++) {
      expect(dailyRateFromPeriod3[i]).toBeLessThan(dailyRateFromPeriod3[i - 1]);
    }
  });

  it('repriceUnpaidScheduleInterest tính lãi giảm dần đúng Actual/365 cho các kỳ chưa trả khi đổi lãi suất', () => {
    const original = makeSchedules();
    const rows = repriceUnpaidScheduleInterest(original, baseContract, '2026-02-20');

    expect(rows[0]).toBe(original[0]);
    expect(rows.map(r => r.InterestAmount)).toEqual(expectedDecliningInterests);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].TotalAmount).toBe(rows[i].PrincipalAmount + rows[i].InterestAmount);
    }
    expect(rows.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);
  });

  it('kỳ đã có bản ghi thu một phần vẫn trừ theo gốc thực thu paidPrincipalOf', () => {
    const partial = makeSchedules();
    partial[0] = {
      ...partial[0],
      IsPaid: false,
      ActualPaidPrincipal: 5_000_000,
      ActualPaidInterest: 1_019_178,
    };

    const recalc = recalculateSchedules(partial, baseContract, '2026-02-20');
    const repriced = repriceUnpaidScheduleInterest(partial, baseContract, '2026-02-20');

    const expectedAfterPartial = [
      Math.round(120_000_000 * 0.10 * 31 / 365),
      Math.round(115_000_000 * 0.10 * 28 / 365),
      Math.round(95_000_000 * 0.12 * 31 / 365),
      Math.round(75_000_000 * 0.12 * 30 / 365),
      Math.round(55_000_000 * 0.12 * 31 / 365),
      Math.round(35_000_000 * 0.12 * 30 / 365),
    ];

    expect(recalc.map(r => r.InterestAmount)).toEqual(expectedAfterPartial);
    expect(repriced.map(r => r.InterestAmount)).toEqual(expectedAfterPartial);
    expect(recalc.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);
  });

  it('không làm gãy khoản vay gốc cuối kỳ và ân hạn gốc', () => {
    const bulletContract = { ...baseContract, PrincipalRepaymentMethod: 'Gốc trả cuối kỳ', RateHistory: undefined };
    const bulletRows = dueDates.map((dueDate, idx) => ({
      Id: idx + 1,
      ContractId: 1,
      PeriodNumber: idx + 1,
      DueDate: dueDate,
      PrincipalAmount: idx === 5 ? 120_000_000 : 0,
      InterestAmount: 0,
      TotalAmount: 0,
      IsPaid: false,
    } as RepaymentSchedule));

    const bulletRecalc = recalculateSchedules(bulletRows, bulletContract, '2026-02-01');
    const bulletRepriced = repriceUnpaidScheduleInterest(bulletRows, bulletContract, '2026-02-01');
    expect(bulletRecalc[5].InterestAmount).toBe(Math.round(120_000_000 * 0.10 * 30 / 365));
    expect(bulletRepriced[5].InterestAmount).toBe(Math.round(120_000_000 * 0.10 * 30 / 365));
    expect(bulletRecalc.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);

    const graceContract = { ...baseContract, PrincipalGracePeriodMonths: 2, RateHistory: undefined };
    const graceRecalc = recalculateSchedules(bulletRows, graceContract, '2026-02-01');
    expect(graceRecalc.map(r => r.PrincipalAmount)).toEqual([0, 0, 30_000_000, 30_000_000, 30_000_000, 30_000_000]);
    expect(graceRecalc[2].InterestAmount).toBe(Math.round(120_000_000 * 0.10 * 31 / 365));
    expect(graceRecalc[3].InterestAmount).toBe(Math.round(90_000_000 * 0.10 * 30 / 365));
    expect(graceRecalc.reduce((sum, r) => sum + r.PrincipalAmount, 0)).toBe(120_000_000);
  });
});
