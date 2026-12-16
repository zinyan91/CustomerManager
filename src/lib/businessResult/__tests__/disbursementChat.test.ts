import { expect, it } from 'vitest';
import { splitChatReportFiles } from '../../reports/splitChatReportFiles';
import { prepareKqkdChatImport } from '../chatImport';
import { defaultKqkdSheet } from '../seed';
import { disbursementHighlight } from '../../dashboard/leaderReports';

const files = [
  new File(['Mã khách hàng,SODUQUYDOI\n001,1450'], 'DU NO 15.12.csv'),
  new File(['Loai san pham,So du quy doi,Ngay bao cao\nFIXDEP,5000000,15/12/2025'], 'CASA.csv'),
  new File(['Mã khách hàng,Tên khách hàng,DUDAU,CREDIT,DEBIT,DUCUOI,Ngày mở\n001,A,1000,0,50,950,10/10/2025\n001,A,0,500,0,500,10/12/2025\n002,B,200,0,200,0,10/10/2025'], 'THU NO - GIAI NGAN 15.12.csv'),
];
const record = { sheet: defaultKqkdSheet(), version: 5, updatedAt: null };

it('lưu cùng ngày ghi trên tên tệp, giữ đủ giao dịch và cả khoản tất toán', async () => {
  const { kqkd, disbursements } = await splitChatReportFiles(files);
  expect(disbursements[0].period).toBe('2025-12-15');
  const proposal = await prepareKqkdChatImport(kqkd, record, true, disbursements);
  expect(proposal.periods[0].filenames).toContain(files[2].name);
  expect(disbursementHighlight(proposal.disbursements)).toMatchObject({
    period: '2025-12-15', totals: { openingBalance: 1200, disbursed: 500, collected: 250, closingBalance: 1450, settledLoans: 1 },
  });
});

it('không ghép sai kỳ hoặc tự tính phát sinh từ số dư', async () => {
  const { kqkd, disbursements } = await splitChatReportFiles(files);
  const other = { ...disbursements[0], period: '2025-12-14' };
  const pair = await prepareKqkdChatImport([kqkd[0]], record, true, disbursements);
  expect(pair.disbursements[0].period).toBe('2025-12-15');
  expect((await prepareKqkdChatImport(kqkd, record, true, [other])).disbursements).toEqual([]);
  expect((await prepareKqkdChatImport(kqkd, record, true)).disbursements).toEqual([]);
});

it('chặn số dư cuối kỳ không khớp', async () => {
  const { kqkd, disbursements } = await splitChatReportFiles(files);
  kqkd[0] = new File(['SODUQUYDOI\n1500'], 'du-no.csv');
  await expect(prepareKqkdChatImport(kqkd, record, true, disbursements)).rejects.toThrow(/không khớp/);
});
