import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LoanTrackingRow } from '../../../types/loanTracking';
import { assertLoanTrackingRows } from '../validate';

const dbMock = vi.hoisted(() => ({
  single: vi.fn(),
}));

vi.mock('../../supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: dbMock.single,
        }),
      }),
    }),
  },
}));

import { fetchLoanTrackingRows } from '../../api/loanTrackingApi';

const validRow = (extra: Partial<LoanTrackingRow> = {}): LoanTrackingRow => ({
  unitCode: '2002',
  customerCode: '005430448',
  customerName: 'Nguyễn Văn A',
  account: '000012345678',
  rate: 8.5,
  balance: 1_000_000,
  convertedBalance: 1_000_000,
  maturity: '2027-06-30',
  nextRateDate: '2027-01-15',
  nextDueDate: '2026-12-25',
  ...extra,
});

afterEach(() => {
  dbMock.single.mockReset();
});

describe('assertLoanTrackingRows & fetchLoanTrackingRows', () => {
  it('chấp nhận dòng đúng khuôn kể cả các trường tùy chọn', () => {
    const rows = [
      validRow(),
      validRow({
        rate: null,
        balance: null,
        convertedBalance: null,
        maturity: null,
        sourceOfficerCode: '005331002',
        paidDate: '2026-12-05',
        overdueInterest: 0,
        nextPrincipal: 100,
        nextInterest: 10,
        cutoff: '2026-12-10',
        kunn: { id: 1, customerId: 2, number: 'GNN-01' },
      }),
    ];
    expect(assertLoanTrackingRows(rows, '2026-12-10')).toBe(rows);
  });

  it('từ chối dữ liệu không phải mảng hoặc sai kiểu trường kèm tên kỳ', () => {
    expect(() => assertLoanTrackingRows(null, '2026-12-10')).toThrow(/2026-12-10/);
    expect(() => assertLoanTrackingRows({}, '2026-12-10')).toThrow(/2026-12-10/);
    expect(() => assertLoanTrackingRows([{ ...validRow(), rate: '8.5' }], '2026-12-10')).toThrow(/2026-12-10/);
    expect(() => assertLoanTrackingRows([{ ...validRow(), customerCode: 123 }], '2026-12-10')).toThrow(/2026-12-10/);
    expect(() => assertLoanTrackingRows([{ ...validRow(), kunn: { id: '1', customerId: 2, number: 'GNN' } }], '2026-12-10')).toThrow(/2026-12-10/);
  });

  it('fetchLoanTrackingRows kiểm khuôn Rows trả về từ CSDL', async () => {
    const ok = [validRow()];
    dbMock.single.mockResolvedValueOnce({ data: { Rows: ok }, error: null });
    expect(await fetchLoanTrackingRows('2026-12-10')).toEqual(ok);

    dbMock.single.mockResolvedValueOnce({ data: { Rows: [{ account: 99 }] }, error: null });
    await expect(fetchLoanTrackingRows('2026-12-10')).rejects.toThrow(/2026-12-10/);
  });
});
