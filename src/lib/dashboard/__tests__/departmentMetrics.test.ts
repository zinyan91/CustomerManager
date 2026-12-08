import { describe, expect, it } from 'vitest';
import type { DebtReportRow } from '../../../types/debtReport';
import { departmentOfficerDebt } from '../departmentMetrics';

const debt = (customerCode: string, totalDebt: number, cicGroup: number | null, selfGroup: number | null = null): DebtReportRow => ({
  customerCode, customerName: customerCode, totalDebt, cicGroup, selfGroup,
  provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
});

describe('Dư nợ theo cán bộ quản lý', () => {
  it('gộp CIF cùng khách, chọn nhóm hiệu lực cao nhất và giữ đủ tổng dư nợ', () => {
    const result = departmentOfficerDebt([
      debt('00012', 50, null, 1), debt('12', 70, 2, 1), debt('15', 30, 1),
      debt('16', 20, 3), debt('17', 15, 4), debt('18', 10, 5), debt('20', 0, null),
    ], [
      { customerCode: '12', officerCode: '100' }, { customerCode: '00015', officerCode: '100' },
      { customerCode: '16', officerCode: '200' }, { customerCode: '17', officerCode: '200' },
      { customerCode: '18', officerCode: '200' }, { customerCode: '20', officerCode: '300' },
    ], { 100: 'Cán bộ A', 200: 'Cán bộ B' });

    expect(result).toEqual({
      rows: [
        { code: '100', name: 'Cán bộ A', group1: 30, group2: 120, group3: 0, group4: 0, group5: 0, total: 150 },
        { code: '200', name: 'Cán bộ B', group1: 0, group2: 0, group3: 20, group4: 15, group5: 10, total: 45 },
      ],
      totals: { group1: 30, group2: 120, group3: 20, group4: 15, group5: 10, total: 195 },
    });
  });

  it('giữ phần chưa rõ cán bộ trong dòng riêng và không nhân đôi số tiền', () => {
    const result = departmentOfficerDebt([debt('12', 200, null), debt('13', 70, 4), debt('14', 100, 2)], [
      { customerCode: '12', officerCode: 'A1' }, { customerCode: '012', officerCode: '' },
      { customerCode: '13', officerCode: 'A1' }, { customerCode: '13', officerCode: 'A2' },
    ], {});

    expect(result.rows).toEqual([
      { code: 'A1', name: 'A1', group1: 200, group2: 0, group3: 0, group4: 0, group5: 0, total: 200 },
      { code: '', name: 'Chưa xác định', group1: 0, group2: 100, group3: 0, group4: 70, group5: 0, total: 170 },
    ]);
    expect(result.totals.total).toBe(370);
  });
});
