// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useAiKqkdImport } from '../useAiKqkdImport';
import { defaultKqkdSheet } from '../../lib/businessResult/seed';
import { splitChatReportFiles } from '../../lib/reports/splitChatReportFiles';
import { onReportSaved } from '../../lib/reports/reportRefresh';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ supabase: { rpc, from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({
    data: { Data: defaultKqkdSheet(), Version: 4, UpdatedAt: null }, error: null,
  }) }) }),
}) } }));
vi.mock('../../lib/api/customerNameApi', () => ({ fetchCustomerNamesByCifAPI: async () => new Map() }));

it('Felix chỉ báo cập nhật cả hai phần sau khi lưu chung thành công', async () => {
  const files = [
    ['DU NO 15.12.csv', 'Mã khách hàng,SODUQUYDOI\n001,100'],
    ['THU NO - GIAI NGAN 15.12.csv', 'Mã khách hàng,Tên khách hàng,DUDAU,CREDIT,DEBIT,DUCUOI,Ngày mở\n001,A,0,100,0,100,10/12/2025'],
  ].map(([name, text]) => ({ name, size: text.length, arrayBuffer: async () => new TextEncoder().encode(text).buffer } as File));
  const batch = await splitChatReportFiles(files);
  const changed = vi.fn();
  const stop = onReportSaved(changed);
  const { result, unmount } = renderHook(() => useAiKqkdImport('editor', true));
  try {
    await act(async () => result.current.prepare(batch.kqkd, batch.disbursements));
    rpc.mockReturnValueOnce({ single: async () => ({ error: { message: 'Lỗi lưu giao dịch' } }) });
    await act(async () => result.current.save());
    expect(result.current.error).toBe('Lỗi lưu giao dịch');
    expect(changed).not.toHaveBeenCalled();
    rpc.mockReturnValueOnce({ single: async () => ({ data: { Version: 5 } }) });
    await act(async () => result.current.save());
    expect(rpc).toHaveBeenLastCalledWith('save_kqkd_with_disbursements', expect.objectContaining({
      expected_version: 4, disbursements: batch.disbursements, debt_reports: [{ day: '2025-12-15', rows: expect.any(Array) }],
    }));
    expect(changed.mock.calls).toEqual([[{ kind: 'kqkd' }], [{ kind: 'disbursement', period: '2025-12-15' }]]);
  } finally {
    stop();
    unmount();
  }
});

import { useAiLoanTrackingImport } from '../useAiLoanTrackingImport';
import { publishCombinedReports } from '../publishCombinedReports';

const saveLoans = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/loanTrackingApi', () => ({
  fetchLoanTrackingUploadStamp: async () => 'previous',
  saveLoanTrackingReport: saveLoans,
}));

it.each([false, true])('một bảng cập nhật hai báo cáo, lỗi lưu khoản vay %s', async fail => {
  const csv = [
    'Danh mục',
    'Ngày chốt;CIF;Mã đơn vị;Khách hàng;Số TK;Lãi suất;DUCUOITCBS;Dư nợ quy đổi;Ngày đáo hạn;Ngày điều chỉnh lãi;Ngày đến hạn kỳ sau',
    '16/12/2025;001;02;An;0012;7.5;100;100;05/02/2031;03/02/2027;15/01/2027',
  ].join('\n');
  const file = { name: 'bang.csv', size: csv.length, arrayBuffer: async () => new TextEncoder().encode(csv).buffer } as File;
  const batch = await splitChatReportFiles([file]);
  const { result, unmount } = renderHook(() => ({
    business: useAiKqkdImport('editor', true), loans: useAiLoanTrackingImport('editor', true),
  }));
  rpc.mockReturnValueOnce({ single: async () => ({ data: { Version: 5 } }) });
  if (fail) saveLoans.mockRejectedValueOnce(new Error('Lỗi ghi khoản vay'));
  let reply = '';
  await act(async () => {
    reply = await publishCombinedReports(batch.loanTracking!, file, result.current.business.prepare, result.current.loans.prepare);
  });
  expect(result.current.business.saved).toBe(true);
  expect(result.current.loans.saved).toBe(!fail);
  expect(reply).toContain('Đã cập nhật ngày 16/12/2025');
  expect(reply).toContain('100 đồng');
  expect(reply).toContain(fail ? 'Chưa lưu. Lỗi ghi khoản vay' : 'Đã cập nhật. Tệp có 1 khoản vay');
  expect(saveLoans).toHaveBeenLastCalledWith(expect.any(String), file.name, batch.loanTracking?.rows.map(row => ({ ...row, cutoff: '2025-12-16' })), 'previous');
  unmount();
});

it('cùng một tệp có dư nợ quy đổi và giao dịch thì lưu chung sau đối soát', async () => {
  const csv = 'Mã khách hàng,Tên khách hàng,DUDAU,CREDIT,DEBIT,DUCUOI,Ngày mở,SODUQUYDOI\n001,A,0,100,20,80,10/12/2025,80';
  const file = { name: 'bang 15.12.csv', size: csv.length, arrayBuffer: async () => new TextEncoder().encode(csv).buffer } as File;
  const batch = await splitChatReportFiles([file]);
  expect(batch.kqkd).toEqual([file]);
  const { result, unmount } = renderHook(() => useAiKqkdImport('editor', true));
  rpc.mockReturnValueOnce({ single: async () => ({ data: { Version: 5 } }) });
  let reply = '';
  await act(async () => {
    reply = await publishCombinedReports(batch.loanTracking, file, result.current.prepare, vi.fn(), batch.disbursements);
  });
  expect(reply).toContain('Thu nợ 20 đồng, giải ngân 100 đồng');
  expect(rpc).toHaveBeenLastCalledWith('save_kqkd_with_disbursements', expect.objectContaining({
    debt_reports: expect.any(Array), disbursements: expect.any(Array),
  }));
  unmount();
});

it('Felix cập nhật KQKD và tài khoản FIXDEP từ tệp không có tên chuẩn', async () => {
  const csv = 'CIF,Tên khách hàng,Loại sản phẩm,Số dư quy đổi,Ngày báo cáo,Số TK,Lãi suất,Ngày mở,Ngày đáo hạn\n' +
    '="001",Khách mới,FIXDEP,5000000,15/12/2025,="00042",5.5%,01/12/2025,20/12/2025\n002,B,CASA,1000000,15/12/2025,777,,,';
  const file = { name: 'abc.csv', size: csv.length, arrayBuffer: async () => new TextEncoder().encode(csv).buffer } as File;
  const batch = await splitChatReportFiles([file]);
  expect(batch.loanTracking).toBeNull();
  const { result, unmount } = renderHook(() => useAiKqkdImport('editor', true));
  rpc.mockReturnValueOnce({ single: async () => ({ data: { Version: 5 } }) });
  rpc.mockResolvedValueOnce({ data: { created: 1, pending: 0 } });
  await act(async () => {
    expect(await result.current.prepare(batch.kqkd)).toMatchObject({ crm: { created: 1, pending: 0 } });
  });
  expect(result.current.saved).toBe(true);
  expect(rpc).toHaveBeenCalledWith('save_kqkd_with_deposit_reports', expect.objectContaining({
    deposit_reports: [{ day: '2025-12-15', cifs: ['1'], accounts: [
      { cif: '1', name: 'Khách mới', account: '00042', core: '00042', balance: 5000000, rate: 5.5, opened: '2025-12-01', maturity: '2025-12-20' },
    ] }],
  }));
  const { depositReply } = await import('../../lib/businessResult/depositReply');
  const reply = depositReply(result.current.proposal!.deposits[0], '2025-12-15', { created: 1, pending: 0 });
  expect(reply).toContain('Đã thêm 1 khách hàng mới');
  for (const value of ['6.000.000', '1.000.000', '5.000.000', '1–5 ngày 1']) expect(reply).toContain(value);
  unmount();
});
