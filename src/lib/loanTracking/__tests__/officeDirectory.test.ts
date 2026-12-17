import { expect, it } from 'vitest';
import { managedLoan, officerDirectory } from '../officeDirectory';

const loan = {
  account: '01', unitCode: '1', customerCode: '0007', customerName: 'A',
  rate: null, balance: null, convertedBalance: null, maturity: null, nextRateDate: null, nextDueDate: null,
};
const crm = { CifKh: '7', OwnerId: 'owner' };
const staff = [{ code: '003', name: 'An', userId: 'owner' }];
const period = (day: string, officerCode: string) => ({ period: day, rows: [{ customerCode: '007', officerCode }] });
const tx = [period('2026-11-30', 'old'), period('2026-12-16', 'current')];
const debt = [period('2026-12-16', 'ln')];

it('ưu tiên phân công CRM, mã trên khoản, dư nợ cùng ngày, thu nợ, tài khoản CRM rồi lịch sử', () => {
  const input = { ...loan, sourceOfficerCode: 'file' };
  const direct = officerDirectory([{ ...crm, OfficerCode: 'crm' }], staff, [], debt, tx);
  expect(managedLoan(input, direct).officerCode).toBe('crm');
  const imported = officerDirectory([crm], staff, [], debt, tx);
  expect(managedLoan(input, imported).officerCode).toBe('file');
  expect(managedLoan(loan, imported).officerCode).toBe('ln');
  expect(managedLoan(loan, officerDirectory([crm], staff, [], [], tx)).officerCode).toBe('current');
  const past = [tx[0], period('2026-12-16', '')];
  expect(managedLoan(loan, officerDirectory([crm], staff, [], [], past)).officerName).toBe('An');
  expect(managedLoan(loan, officerDirectory([], staff, [], [], past)).officerCode).toBe('old');
});

it('không lấy kỳ tương lai, không đoán lịch sử mâu thuẫn, không lấy tài khoản quản trị mặc định', () => {
  const roles = [{ UserId: 'owner', Role: 'master_admin', FullName: 'Admin' }];
  const directory = officerDirectory([crm], [], roles, [period('2026-10-31', 'other'), ...debt],
    [tx[0], period('2026-12-01', ''), tx[1]], '2026-12-15');
  expect(managedLoan(loan, directory).officerName).toBe('Chưa xác định');
  expect(managedLoan(loan, officerDirectory([crm], [], [{ ...roles[0], Role: 'user', FullName: 'Lan' }], [], [])).officerName).toBe('Lan');
});
