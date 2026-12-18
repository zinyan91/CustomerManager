import { describe, expect, it } from 'vitest';
import { creditDocumentType } from '../ai/creditDocument';
import { contractCandidates, contractReview, reviewedContract, parseLoanDocument } from '../contractIntake';
import type { Customer, CreditContract, MortgageContract } from '../../types';

const customer = { Id: 7, FullName: 'A', NationalId: '000000000001', CifKh: '001' } as Customer;
const other = { Id: 8, FullName: 'B', NationalId: '000000000002', CifKh: '002' } as Customer;
const raw = {
  number: '99/HĐTD_1/123', method: 'limit', amount: 6700000000, purpose: 'Kinh doanh',
  signed: '2025-10-27', drawUntil: '2026-10-27', loanMonths: 6,
  borrowers: [{ nationalId: customer.NationalId }, { nationalId: other.NationalId }],
  mortgages: [{ number: 'A.HĐTC.01', signed: '2024-05-22' }],
};
const mortgage = { Id: 1, CustomerId: 7, MortgageNumber: 'A.HDTC.01', SignedDate: '2024-05-22',
  IsReleased: false, CollateralIds: [11], CreditContractIds: [] } as MortgageContract;
const assets = [{ Id: 11, CustomerId: 7, AssetCode: 'TS01' }];
const existing: CreditContract = { Id: 5, CustomerId: 7, HdtdNumber: '99 / HDTD_1/123', Note: 'Giữ', CollateralIds: '12' };

describe('Felix đọc hợp đồng tín dụng', () => {
  it.each(['CTD _ HDTD HAN MUC.pdf', 'CTD _ HDTD TUNG LAN.pdf', 'HỢP ĐỒNG TÍN DỤNG TỪNG LẦN'])('%s là hợp đồng', name => {
    expect(creditDocumentType(name)).toBe('contract');
  });
  it('tờ trình nhắc HĐTD vẫn là tờ trình', () => {
    expect(creditDocumentType('Tờ trình cấp tín dụng theo HĐTD')).toBe('proposal');
  });
  it('phân biệt hai người vay và ưu tiên hợp đồng đã có', () => {
    const doc = parseLoanDocument(raw);
    expect(contractCandidates(doc, [customer, other], [])).toHaveLength(2);
    expect(contractCandidates(doc, [customer, other], [existing])).toEqual([customer]);
    expect(() => contractCandidates(doc, [other], [existing])).toThrow(/khớp/);
  });
  it('không ghép bằng tên hoặc CIF suy từ số hợp đồng', () => {
    expect(contractCandidates(parseLoanDocument({ ...raw, borrowers: [{ name: 'A' }] }), [customer], [])).toEqual([]);
  });
  it('đối chiếu chủ hợp đồng thiếu CCCD theo số HĐTD duy nhất và họ tên', () => {
    const owner = { ...customer, FullName: 'TRAN VAN AN', NationalId: null };
    const borrower = { name: 'Trần Văn An', nationalId: '000000000003' };
    const doc = parseLoanDocument({ ...raw, borrowers: [borrower] });
    expect(contractCandidates(doc, [owner, { ...other, FullName: owner.FullName }], [existing])).toEqual([owner]);
    expect(contractCandidates(doc, [owner], [])).toEqual([]);
    expect(() => contractCandidates(doc, [owner, { ...other, NationalId: borrower.nationalId }], [existing])).toThrow();
    expect(() => contractCandidates(doc, [{ ...owner, NationalId: other.NationalId }], [existing])).toThrow();
    expect(() => contractCandidates(doc, [owner], [existing, existing])).toThrow();
    for (const change of [{ cif: '002' }, { name: 'Nguyễn Văn An' }]) {
      expect(() => contractCandidates(parseLoanDocument({ ...raw, borrowers: [{ ...borrower, ...change }] }), [owner], [existing])).toThrow();
    }
  });
  it('hạn mức không lấy 6 tháng từng KUNN làm thời hạn hợp đồng', () => {
    const result = contractReview(parseLoanDocument(raw), 7, [], [mortgage], assets);
    expect(result.fields).toMatchObject({ LoanMethod: 'Hạn mức tín dụng', ContractAmount: 6700000000, LoanPurpose: 'Kinh doanh' });
    expect(result.fields.LoanTenorMonths).not.toBe(6);
    const effective = contractReview(parseLoanDocument({ ...raw, effective: raw.signed }), 7, [], [mortgage], assets);
    expect(effective.fields.LoanTenorMonths).toBe(12);
    expect(effective.fields.ContractEndDate).toBeUndefined();
    expect(result.selected).toEqual([11]);
  });
  it('từng lần không lấy hạn giải ngân sai hoặc ngày ký làm ngày đáo hạn', () => {
    const doc = parseLoanDocument({ ...raw, method: 'single', purpose: 'Mua bất động sản', loanMonths: 180, drawUntil: '2025-04-27', amount: 3000000000 });
    const result = contractReview(doc, 7, [], [], []);
    expect(result.fields).toMatchObject({ LoanMethod: 'Cho vay từng lần', LoanTenorMonths: 180, ContractAmount: 3000000000 });
    expect(result.fields.ContractEndDate).toBeFalsy();
    expect(result.warnings.join(' ')).toMatch(/giải ngân/);
  });
  it('giữ liên kết cũ khi HĐTC và TSBĐ không nhất quán', () => {
    const result = contractReview(parseLoanDocument(raw), 7, [existing], [mortgage], assets);
    expect(result.existing?.Id).toBe(5);
    expect(result.selected).toEqual([12]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
  it.each([{ IsReleased: true }, { CustomerId: 8 }, { SignedDate: '2023-05-22' }, { CollateralIds: [88] }])('không gắn sai tài sản %o', change => {
    const result = contractReview(parseLoanDocument(raw), 7, [], [{ ...mortgage, ...change }], assets);
    expect(result.selected).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});

it('đối chiếu CIF trước khi xử lý số HĐTD và CCCD trùng giữa nhiều khách hàng', () => {
  const duplicate = { ...customer, Id: 8, CifKh: '002' };
  const doc = parseLoanDocument({ ...raw, borrowers: [{ name: 'A', nationalId: customer.NationalId, cif: '002' }] });
  expect(contractCandidates(doc, [customer, duplicate], [existing, { ...existing, Id: 6, CustomerId: 8 }])).toEqual([duplicate]);
});

it('chặn lưu nếu TSBĐ thay đổi hoặc HĐTD đã có người tạo trong lúc duyệt', () => {
  const doc = parseLoanDocument(raw);
  const before = contractReview(doc, 7, [], [mortgage], assets);
  const after = contractReview(doc, 7, [], [], assets);
  expect(() => reviewedContract(before, after, 7, [], 1000, 12)).toThrow('đã thay đổi');
  expect(() => reviewedContract(after, after, 7, [], 1000, 12)).toThrow('TSBĐ');
  const created = contractReview(doc, 7, [existing], [mortgage], assets);
  expect(() => reviewedContract(before, created, 7, [existing], 1000, 12)).toThrow('đã thay đổi');
  expect(() => reviewedContract(before, before, 7, [], 1000, 0)).toThrow('kỳ hạn');
});
