import { expect, it } from 'vitest';
import { identityDraft, identityFields } from '../customerIdentity';
import { parseCreditExtraction } from '../ai/creditExtract';
import { requestsCustomerScan } from '../ai/attachmentIntents';
import { customerToCreate, fillCustomerBlanks } from '../creditIntake';
import type { Customer } from '../../types';

const scan = parseCreditExtraction(JSON.stringify({ customer: {
  fullName: 'An', birthDate: '1990-01-12', address: 'A', temporaryAddress: 'B',
  spouseName: 'Bình', spouseBirthDate: '1991-08-10', spouseIdCardIssueDate: '2025-02-03',
  spouseIdCardIssuePlace: 'BCA', spouseAddress: 'C', spouseTemporaryAddress: 'D',
} })).customer;
const row = { Id: 1, ...customerToCreate(scan) } as Customer;

it('giữ riêng thông tin quét của hai người', () => {
  expect(row).toMatchObject({
    BirthDate: '1990-01-12', SpouseBirthDate: '1991-08-10', SpouseIdCardIssueDate: '2025-02-03',
    Address: 'A', KhlqAddress: 'C', TemporaryAddress: 'B', SpouseTemporaryAddress: 'D',
  });
});
it('đồng bộ riêng từng người và giữ địa chỉ khi bỏ chọn', () => {
  const draft = identityDraft(row);
  expect(identityFields({ ...draft, same: true }, 'E', 'F')).toMatchObject({TemporaryAddress:'E', SpouseTemporaryAddress:'D'});
  expect(identityFields({ ...draft, spouseSame: true }, 'E', 'F')).toMatchObject({TemporaryAddress:'B', SpouseTemporaryAddress:'F'});
});
it('chỉ bổ sung đúng người', () => {
  const existing = { ...row, SpouseBirthDate: null };
  expect(fillCustomerBlanks(existing, scan).patch).toEqual({ SpouseBirthDate: '1991-08-10' });
  expect(fillCustomerBlanks(existing, { ...scan, spouseName: 'Khác' }).patch).toEqual({});
});
it('nhận yêu cầu quét tệp', () => {
  expect(requestsCustomerScan('Quét căn cước')).toBe(true);
  expect(requestsCustomerScan('Đọc thông tin KH từ tờ trình')).toBe(true);
  expect(requestsCustomerScan('Tóm tắt tờ trình cấp tín dụng')).toBe(false);
});
