import { describe, expect, it } from 'vitest';
import type { DisbursementRow } from '../../../types/disbursementReport';
import { debtGroupShares } from '../../debtReport/groupShares';
import { depositBalanceFromKqkd, loanMethodOfProduct, loanMethodStatsFromReport, portfolioFromReports } from '../portfolioStructure';
import type { KqkdSheet } from '../../../types/businessResult';

const loan = (loanType: string, closingBalance: number): DisbursementRow => ({
  customerCode: '1', customerName: 'A', openingBalance: 0, disbursed: 0, collected: 0, closingBalance,
  openDate: null, dueDate: null, limit: 0, loanType, officerCode: '',
});

describe('loanMethodOfProduct', () => {
  it('ba mã bổ sung vốn là hạn mức, mã cầm cố sổ tiết kiệm riêng, còn lại là từng lần; chấp nhận "_" hoặc khoảng trắng', () => {
    expect(loanMethodOfProduct('TDCN CV BO SUNG VLD')).toBe('Hạn mức tín dụng');
    expect(loanMethodOfProduct('TDCN_CV_BO_SUNG_VLD')).toBe('Hạn mức tín dụng');
    expect(loanMethodOfProduct('TDDN_CV_bo_sung_VKD_quy_mo_nho')).toBe('Hạn mức tín dụng');
    expect(loanMethodOfProduct('TDCN_CV_bo_sung_VKD_quy_mo_nho')).toBe('Hạn mức tín dụng');
    expect(loanMethodOfProduct('TDCN_CV_cam_co_STK_VND')).toBe('Cầm cố sổ tiết kiệm');
    expect(loanMethodOfProduct('TDCN CV MUA NHA')).toBe('Cho vay từng lần');
    expect(loanMethodOfProduct('')).toBe('Cho vay từng lần');
  });
});

describe('loanMethodStatsFromReport', () => {
  it('cộng dư nợ cuối kỳ, đếm khoản còn dư nợ; khoản tất toán không tính', () => {
    const stats = loanMethodStatsFromReport([
      loan('TDCN CV BO SUNG VLD', 300), loan('TDDN_CV_bo_sung_VKD_quy_mo_nho', 200),
      loan('TDCN_CV_cam_co_STK_VND', 50), loan('TDCN CV MUA XE', 100), loan('TDCN CV MUA XE', 0),
    ]);
    expect(stats).toEqual([
      { method: 'Hạn mức tín dụng', count: 2, amount: 500 },
      { method: 'Cho vay từng lần', count: 1, amount: 100 },
      { method: 'Cầm cố sổ tiết kiệm', count: 1, amount: 50 },
    ]);
  });
});

describe('portfolioFromReports', () => {
  it('nhóm nợ đếm theo khách hàng từ báo cáo nợ; báo cáo chưa có thì khung trống', () => {
    const shares = debtGroupShares([{
      customerCode: '1', customerName: 'A', selfGroup: 2, cicGroup: 2, totalDebt: 100,
      provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
    }]);
    const p = portfolioFromReports({ period: '2026-11-30', shares }, null);
    expect(p.debtGroupStats[1]).toEqual({ group: 2, count: 1, amount: 100 });
    expect(p.loanMethodStats).toEqual([]);
    expect(p.groupCountUnit).toBe('KH');
  });
});

describe('Huy động trong khung dư nợ', () => {
  const sheet: KqkdSheet = {
    title: 'KQKD', subtitle: '', unitNote: '',
    columns: [
      { id: 'nov', kind: 'value', label: '30/11/2026' }, { id: 'dec', kind: 'value', label: '08/12/2026' },
      { id: 'plan', kind: 'value', label: 'Kế hoạch' }, { id: 'gap', kind: 'gap', label: 'GAP', plan: 'plan' },
    ],
    rows: [{ id: 'huyDong', label: 'Huy động', unit: 'Triệu đồng', sub: false, cumulative: false,
      values: { nov: 180.123456, dec: null, plan: 300 } }],
  };

  it('lấy số thực hiện gần nhất theo đồng, bỏ qua kế hoạch và kỳ trống', () => {
    expect(depositBalanceFromKqkd(sheet)).toBe(180_123_456);
  });

  it('phân biệt huy động bằng 0 với chưa có số liệu', () => {
    expect(depositBalanceFromKqkd(null)).toBeNull();
    expect(depositBalanceFromKqkd({ ...sheet, rows: [{ ...sheet.rows[0], values: { dec: 0 } }] })).toBe(0);
  });
});
