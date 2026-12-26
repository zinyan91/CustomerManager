// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { LoanContract, RepaymentSchedule } from '../../types';

const saveKunnBundleMock = vi.fn();
const fetchSchedulesMock = vi.fn();

vi.mock('../../lib/api', () => ({
  saveKunnBundleAPI: (...args: unknown[]) => saveKunnBundleMock(...args),
  fetchRepaymentSchedulesAPI: (...args: unknown[]) => fetchSchedulesMock(...args),
}));

import { useRepaymentSchedule } from '../useRepaymentSchedule';

const CONTRACT: LoanContract = {
  Id: 50,
  CustomerId: 1,
  ContractNumber: 'HD01/GNN-01',
  ContractType: 1,
  LoanMethod: 'Cho vay từng lần',
  LoanAmount: 120_000_000,
  CurrentBalance: 120_000_000,
  DisbursementDate: '2026-01-01',
  RepaymentStartDate: '2099-02-01',
  KunnDueDate: '2099-04-01',
  KunnTenor: '3 tháng',
  LoanTenorMonths: 3,
  InterestRate: 0.08,
  PreferentialRate: 0.08,
  PreferentialPeriodMonths: 12,
  PostPreferentialRate: 0.11,
  RateFloorAnnual: 0.07,
  PenaltySurcharge: 0.5,
  PrincipalRepaymentMethod: 'Trả đều hàng tháng',
  DebtGroup: 3,
  IsSettled: false,
};

const SCHEDULES: RepaymentSchedule[] = [
  { Id: 1, ContractId: 50, PeriodNumber: 1, DueDate: '2099-02-01', PrincipalAmount: 40_000_000, InterestAmount: 800_000, TotalAmount: 40_800_000, IsPaid: false },
  { Id: 2, ContractId: 50, PeriodNumber: 2, DueDate: '2099-03-01', PrincipalAmount: 40_000_000, InterestAmount: 500_000, TotalAmount: 40_500_000, IsPaid: false },
  { Id: 3, ContractId: 50, PeriodNumber: 3, DueDate: '2099-04-01', PrincipalAmount: 40_000_000, InterestAmount: 250_000, TotalAmount: 40_250_000, IsPaid: false },
];

beforeEach(() => {
  saveKunnBundleMock.mockReset().mockImplementation(async (plan: { contract: Partial<LoanContract>; changes: RepaymentSchedule[] }) => ({
    contract: { ...CONTRACT, ...plan.contract },
    schedules: plan.changes,
  }));
  fetchSchedulesMock.mockReset().mockResolvedValue(SCHEDULES);
});

function setup(contract: LoanContract = CONTRACT, schedules: RepaymentSchedule[] = SCHEDULES, editorOver: Record<string, unknown> = {}) {
  const setLoading = vi.fn();
  const showNotify = vi.fn();
  const setRateHistory = vi.fn();
  const portfolio = {
    setContracts: vi.fn(),
    selectedContract: contract,
    setSelectedContract: vi.fn(),
    schedules,
    setSchedules: vi.fn(),
    setAllSchedulesMap: vi.fn(),
  } as any;
  const editor = {
    setRateHistory,
    newAdjDate: '2026-07-01',
    setNewAdjDate: vi.fn(),
    newAdjBaseRate: '6',
    setNewAdjBaseRate: vi.fn(),
    newAdjMargin: '-2',
    setNewAdjMargin: vi.fn(),
    newAdjPenalty: '',
    setNewAdjPenalty: vi.fn(),
    newAdjReason: 'Điều chỉnh định kỳ',
    setNewAdjReason: vi.fn(),
    ...editorOver,
  } as any;
  const hook = renderHook(() => useRepaymentSchedule({ portfolio, setLoading, showNotify, editor }));
  return { ...hook, setLoading, showNotify, setRateHistory };
}

describe('useRepaymentSchedule & useRateAdjustment', () => {
  it('handleRecalculateSchedule không tự hạ DebtGroup đã nâng thủ công', async () => {
    const { result } = setup({ ...CONTRACT, DebtGroup: 3 });
    await act(async () => { await result.current.handleRecalculateSchedule(); });

    expect(saveKunnBundleMock).toHaveBeenCalledTimes(1);
    expect(saveKunnBundleMock.mock.calls[0][0].contract.DebtGroup).toBe(3);
  });

  it('handleRecalculateSchedule nâng DebtGroup khi có kỳ quá hạn', async () => {
    const overdueContract: LoanContract = {
      ...CONTRACT,
      DebtGroup: 1,
      DisbursementDate: '2019-12-01',
      RepaymentStartDate: '2020-01-01',
      KunnDueDate: '2020-03-01',
    };
    const overdueSchedules: RepaymentSchedule[] = [
      { ...SCHEDULES[0], DueDate: '2020-01-01' },
      { ...SCHEDULES[1], DueDate: '2020-02-01' },
      { ...SCHEDULES[2], DueDate: '2020-03-01' },
    ];
    const { result } = setup(overdueContract, overdueSchedules);
    await act(async () => { await result.current.handleRecalculateSchedule(); });

    expect(saveKunnBundleMock.mock.calls[0][0].contract.DebtGroup).toBe(5);
  });

  it('handleAutoGenerateSchedule giữ nguyên DebtGroup đã nâng thủ công', async () => {
    const { result } = setup({ ...CONTRACT, DebtGroup: 4 });
    await act(async () => { await result.current.handleAutoGenerateSchedule(); });

    expect(saveKunnBundleMock).toHaveBeenCalledTimes(1);
    expect(saveKunnBundleMock.mock.calls[0][0].contract.DebtGroup).toBe(4);
  });

  it('handleRateAdjSave lưu qua buildRateFields (xóa nhánh ưu đãi), áp sàn và giữ PenaltySurcharge', async () => {
    const { result, setRateHistory } = setup();
    await act(async () => { await result.current.handleRateAdjSave(); });

    expect(saveKunnBundleMock).toHaveBeenCalledTimes(1);
    const saved = saveKunnBundleMock.mock.calls[0][0].contract as LoanContract;
    expect(saved.PreferentialRate).toBeNull();
    expect(saved.PreferentialPeriodMonths).toBeNull();
    expect(saved.PostPreferentialRate).toBeNull();
    expect(saved.BaseRate).toBeCloseTo(0.06, 10);
    expect(saved.MarginRate).toBeCloseTo(-0.02, 10);
    expect(saved.RateFloorAnnual).toBeCloseTo(0.07, 10);
    expect(saved.PenaltySurcharge).toBe(0.5);
    expect(saved.InterestRate).toBeCloseTo(0.075, 10);
    const history = saved.RateHistory as Array<{ ratePercent: number; penaltyPercent?: number }>;
    expect(history).toHaveLength(1);
    expect(history[0].ratePercent).toBeCloseTo(7.5, 10);
    expect(history[0].penaltyPercent).toBe(0.5);
    expect(setRateHistory).toHaveBeenCalledWith(history);
  });
});
