import { expect, it } from 'vitest';
import { linkCreditBatch } from '../creditBatch';
import { normalizeCustomer, type CreditExtraction } from '../creditExtract';

const file = (name: string, nationalId: string, documentType: 'valuation' | 'identity'): CreditExtraction => ({
  customer: normalizeCustomer({ fullName: name, nationalId }), collaterals: [], documentType,
});

it('không suy CCCD từ tên trùng hoặc thay CCCD sẵn có', () => {
  const a = file('Người Một', '000000000001', 'identity');
  const b = file('Người Một', '000000000002', 'identity');
  const v = file('NGUOI MOT', '', 'valuation');
  expect(linkCreditBatch([v, a, b])[0].customer.nationalId).toBe('');
  expect(linkCreditBatch([v, a])[0].customer.nationalId).toBe('000000000001');
  expect(linkCreditBatch([file('NGUOI MOT', '000000000003', 'valuation'), a])[0].customer.nationalId).toBe('000000000003');
});

it('lọc người trùng tên theo CIF, kể cả CIF bắt đầu bằng số 0', () => {
  const a = file('Nguyễn Thành Đạt', '000000000001', 'identity');
  const b = file('Nguyễn Thành Đạt', '000000000002', 'identity');
  a.customer.cif = '001';
  b.customer.cif = '01';
  const v = file('NGUYEN THANH DAT', '', 'valuation');
  v.customer.cif = '01';
  expect(linkCreditBatch([v, a, b])[0].customer).toMatchObject({ cif: '01', nationalId: '000000000002' });
  v.customer.cif = '0009';
  expect(linkCreditBatch([b, v])[1].customer).toMatchObject({ cif: '0009', nationalId: '' });
});

it('giữ một CIF chung khi tên khớp nhưng giấy tờ trong lượt gửi có nhiều số', () => {
  const a = file('Nguyễn Thành Đạt', '000000000001', 'identity');
  const b = file('Nguyễn Thành Đạt', '000000000002', 'identity');
  a.customer.cif = b.customer.cif = '0008';
  const v = file('NGUYEN THANH DAT', '', 'valuation');
  expect(linkCreditBatch([b, v, a])[1].customer).toMatchObject({ cif: '0008', nationalId: '' });
});
