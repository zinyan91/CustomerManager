import { expect, it } from 'vitest';
import { combineSavingsPortfolio } from '../savingsPortfolio';
import { SAMPLE } from './fixtures/savingsPledgeSample';

it('gộp tài khoản FIXDEP với đúng sổ cùng khách, dùng số dư và lãi suất kỳ báo cáo', () => {
  const book = { ...SAMPLE.books[0], BookNumber: '000123' };
  const account = { Account: '0099', CoreAccount: '123', CustomerId: book.CustomerId,
    BalanceVnd: 400_000_000, InterestPercent: 0, OpenDate: null, MaturityDate: null };
  const unrelated = { ...account, Account: '0088', CustomerId: book.CustomerId + 1 };
  const rows = combineSavingsPortfolio([book], [account, unrelated]);
  expect(rows).toHaveLength(2);
  expect(rows.find(row => row.manualBook)).toMatchObject({
    number: '0099', balanceVnd: 400_000_000, rate: 0, openDate: book.OpenDate,
    manualBook: { Id: book.Id },
  });
  expect(rows.find(row => row.number === '0088')?.manualBook).toBeUndefined();
});

it('giữ riêng khi có hai sổ cùng khớp một số tài khoản', () => {
  const book = { ...SAMPLE.books[0], BookNumber: '00123' };
  const other = { ...book, Id: book.Id + 1, BookNumber: '123' };
  const rows = combineSavingsPortfolio([book, other], [{ Account: '123', CoreAccount: '99', CustomerId: book.CustomerId,
    BalanceVnd: 100, InterestPercent: null, OpenDate: null, MaturityDate: null }]);
  expect(rows).toHaveLength(3);
});

it('hiện CIF và tên trên tệp khi chưa có hồ sơ CRM', async () => {
  const { savingsReportRows, filterSavingsReport } = await import('../savingsPortfolioReport');
  const rows = combineSavingsPortfolio([], [{
    CustomerId: null, ReportCif: '1234', ReportName: 'Khách mới', Account: '006', CoreAccount: '006',
    BalanceVnd: 500, InterestPercent: 5, OpenDate: null, MaturityDate: '2027-01-01',
  }]);
  const report = savingsReportRows(rows, [], {});
  expect(filterSavingsReport(report, '1234', null)).toMatchObject([
    { customerName: 'Khách mới', balanceVnd: 500, officerName: 'Chưa phân công' },
  ]);
});
