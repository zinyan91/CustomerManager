import { expect, it } from 'vitest';
import { prepareKqkdChatImport } from '../chatImport';
import { defaultKqkdSheet } from '../seed';
import { importedOfficerDebt } from '../../dashboard/importedOfficerDebt';
import { importedLoanMethods, portfolioFromReports } from '../../dashboard/portfolioStructure';

it('giữ kỳ Thu nợ – Giải ngân cho bản cũ và không gán khoản thiếu mã vào vay từng lần', () => {
  const row = { customerCode: '1', officerCode: '', group: 1, totalDebt: 30 };
  const methods = importedLoanMethods([row]);
  expect(portfolioFromReports({ period: '2025-12-15', stats: [], methods },
    { period: '2025-11-30', rows: [] }).methodPeriod).toBe('2025-11-30');
  expect(importedLoanMethods([{ ...row, loanType: '' }])?.at(-1)).toEqual({
    method: 'Chưa xác định', count: 1, amount: 30,
  });
});

it('đếm từng khoản theo TDCN_TDDN và dùng ngày chốt thay cho kỳ Thu nợ – Giải ngân', async () => {
  const file = new File(['Mã khách hàng,SODUQUYDOI,TDCN_TDDN\n1,30,="CV BO SUNG VLD"\n1,40,DN_CV BO SUNG VKD QUY MO NHO\n2,10,CV cam co STK VND\n3,20,CV mua nha\n4,0,CV mua nha'], 'DU NO 20251215.csv');
  const result = await prepareKqkdChatImport([file], { sheet: defaultKqkdSheet(), version: 2, updatedAt: null }, true);
  const report = result.debtReports[0];
  const data = portfolioFromReports({ period: report.day, stats: [], methods: importedLoanMethods(report.rows) },
    { period: '2025-12-31', rows: [] });
  expect(data.methodPeriod).toBe('2025-12-15');
  expect(data.loanMethodStats).toEqual([
    { method: 'Hạn mức tín dụng', count: 2, amount: 70 },
    { method: 'Cho vay từng lần', count: 1, amount: 20 },
    { method: 'Cầm cố sổ tiết kiệm', count: 1, amount: 10 },
  ]);
});

it('lưu đúng kỳ, nhóm cao nhất theo CIF, ưu tiên CSV và chỉ dùng mã bổ sung khi thiếu', async () => {
  const files = [
    new File(['Mã khách hàng,SODUQUYDOI,UDF_QLTK,NN_THAM_CHIEU_CIC,NHOMNO_KT\n="001",30,="0008",2,1\n1,40,,3,1\n2,10,,,4\n3,20,,1,1'], 'DU NO 15.12.csv'),
    new File(['Loai san pham,So du quy doi,Ngay bao cao\nFIXDEP,5000000,15/12/2025'], 'CASA.csv'),
  ];
  const result = await prepareKqkdChatImport(files, { sheet: defaultKqkdSheet(), version: 2, updatedAt: null }, true);
  expect(result.debtReports[0].day).toBe('2025-12-15');
  expect(JSON.stringify(result.sheet)).not.toContain('0008');
  const data = importedOfficerDebt(result.debtReports[0].rows, new Map([['1','X'],['2','B']]), { '8': 'An' });
  expect(data.totals.total).toBe(100);
  expect(data.stats).toEqual([
    { group: 1, count: 1, amount: 20 },
    { group: 2, count: 0, amount: 0 },
    { group: 3, count: 1, amount: 70 },
    { group: 4, count: 1, amount: 10 },
    { group: 5, count: 0, amount: 0 },
  ]);
  expect(data.rows).toMatchObject([{ name: 'An', group3: 70 }, { code: 'B', group4: 10 }, { code: '', total: 20 }]);
});

it('không tự chọn một trong hai mã quản lý mâu thuẫn', () => {
  const rows = ['A', 'B'].map(officerCode => ({ customerCode: '1', officerCode, group: 1, totalDebt: 12 }));
  expect(importedOfficerDebt(rows, new Map([['1','A']]), {}).rows).toMatchObject([{ code: '', total: 24 }]);
});

it('giữ CIF nhân sự đủ 9 chữ số khi thiếu tên và gộp mã rút gọn từ nguồn bổ sung', () => {
  const rows = ['001234567', '', '007654321'].map((officerCode, i) => ({
    officerCode, customerCode: String(i + 1), totalDebt: 30, group: 1,
  }));
  const data = importedOfficerDebt(rows, new Map([['2', '1234567']]), { '007654321': 'An' });
  expect(data.rows).toMatchObject([
    { code: '001234567', name: '001234567', total: 60 },
    { code: '007654321', name: 'An', total: 30 },
  ]);
});
