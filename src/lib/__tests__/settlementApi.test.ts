import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { LoanContract, RepaymentSchedule } from '../../types';
import type { EarlySettlementQuote } from '../loanSettlement';

const rpcMock = vi.fn();
const fetchSchedulesMock = vi.fn();

vi.mock('../supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

vi.mock('../api/loanContractApi', () => ({
  fetchRepaymentSchedulesAPI: (...args: unknown[]) => fetchSchedulesMock(...args),
}));

import { applyEarlySettlementAPI } from '../api/settlementApi';

const CONTRACT: LoanContract = {
  Id: 99,
  CustomerId: 1,
  ContractNumber: 'KUNN-TT-01',
  ContractType: 1,
  LoanAmount: 60_000_000,
  CurrentBalance: 50_000_000,
  DebtGroup: 2,
  IsSettled: false,
};

const SETTLED_ROW: RepaymentSchedule = {
  Id: 2,
  ContractId: 99,
  PeriodNumber: 2,
  DueDate: '2026-02-15',
  PaymentDate: '2026-02-15',
  PrincipalAmount: 50_000_000,
  ActualPaidPrincipal: 50_000_000,
  InterestAmount: 230_137,
  ActualPaidInterest: 230_137,
  OverdueDays: 0,
  OverdueInterestAmount: 0,
  PrepaidPrincipalAmount: 0,
  TotalAmount: 50_230_137,
  ActualPaidAmount: 50_230_137,
  IsPaid: true,
  Note: 'Tất toán trước hạn ngày 15/02/2026',
};

const QUOTE: EarlySettlementQuote = {
  canSettle: true,
  contractId: 99,
  settlementDate: '2026-02-15',
  basisStartDate: '2026-02-01',
  accruedDays: 14,
  remainingPrincipal: 50_000_000,
  effectiveRatePercent: 12,
  accruedInterest: 230_137,
  penaltyRatePercent: 0,
  penaltyFee: 0,
  totalSettlementAmount: 50_230_137,
  settlingPeriodNumber: 2,
  targetScheduleId: 2,
  futureScheduleIds: [3, 4],
  settledRow: SETTLED_ROW,
};

beforeEach(() => {
  rpcMock.mockReset().mockResolvedValue({ data: null, error: null });
  fetchSchedulesMock.mockReset().mockResolvedValue([SETTLED_ROW]);
});

describe('applyEarlySettlementAPI', () => {
  it('gọi RPC apply_early_settlement nguyên tử với đủ 4 tham số và trả về hợp đồng đã tất toán', async () => {
    const res = await applyEarlySettlementAPI(CONTRACT, QUOTE);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith('apply_early_settlement', {
      p_contract_id: 99,
      p_settled_date: '2026-02-15',
      p_settled_row: SETTLED_ROW,
      p_delete_schedule_ids: [3, 4],
    });
    expect(fetchSchedulesMock).toHaveBeenCalledWith(99);
    expect(res.contract).toMatchObject({
      Id: 99,
      CurrentBalance: 0,
      IsSettled: true,
      SettledDate: '2026-02-15',
      DebtGroup: 1,
    });
    expect(res.schedules).toEqual([SETTLED_ROW]);
    expect(res.reloadError).toBeNull();
  });

  it('chặn khi quote.canSettle = false và không gọi RPC', async () => {
    await expect(
      applyEarlySettlementAPI(CONTRACT, { ...QUOTE, canSettle: false, blockReason: 'Đã tất toán.' })
    ).rejects.toThrow('Đã tất toán.');
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('ném lỗi rõ khi RPC thất bại và không đọc lại lịch', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'không đủ quyền RLS' } });
    await expect(applyEarlySettlementAPI(CONTRACT, QUOTE)).rejects.toThrow('không đủ quyền RLS');
    expect(fetchSchedulesMock).not.toHaveBeenCalled();
  });

  it('giữ kết quả tất toán khi đọc lại lịch thất bại sau RPC thành công', async () => {
    fetchSchedulesMock.mockRejectedValue(new Error('timeout'));
    const res = await applyEarlySettlementAPI(CONTRACT, QUOTE);
    expect(res.contract.IsSettled).toBe(true);
    expect(res.schedules).toBeNull();
    expect(res.reloadError).toBe('timeout');
  });
});
