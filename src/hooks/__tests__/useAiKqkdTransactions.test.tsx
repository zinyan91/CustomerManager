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
