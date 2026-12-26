import { describe, expect, it } from 'vitest';
import type { Collateral, LoanContract } from '../../../types';
import { computeDashboardHotspots } from '../summary';

const loan = (Id: number, patch: Partial<LoanContract> = {}): LoanContract => ({
  Id,
  CustomerId: 1,
  ContractNumber: `KUNN-${Id}`,
  ContractType: 0,
  LoanAmount: 100_000_000,
  CurrentBalance: 80_000_000,
  ...patch,
});

describe('computeDashboardHotspots', () => {
  it('khử trùng theo Contract.Id giữa kỳ due và KUNN đến hạn, cộng đúng tổng quá hạn/sắp tới hạn/TSĐB', () => {
    const result = computeDashboardHotspots({
      dueInMonthList: [
        { contract: loan(1), state: { daysLeft: -3, period: { TotalAmount: 5_000_000 } } },
        { contract: loan(2), state: { daysLeft: 2, period: { TotalAmount: 4_000_000 } } },
      ],
      dueKunnList: [
        { contract: loan(1), daysLeft: -3 },
        { contract: loan(3, { LoanAmount: 200_000_000, CurrentBalance: 150_000_000 }), daysLeft: -1 },
        { contract: loan(2), daysLeft: 2 },
        { contract: loan(4, { LoanAmount: 90_000_000, CurrentBalance: 90_000_000 }), daysLeft: 4 },
      ],
      dueCollateralList: [
        { collateral: { Id: 1, CustomerId: 1, AppraisedValue: 1_000_000_000 } as Collateral, daysLeft: 20 },
        { collateral: { Id: 2, CustomerId: 1, AppraisedValue: 500_000_000 } as Collateral, daysLeft: 45 },
      ],
      paidPrincipalMap: { 3: 50_000_000 },
    });

    expect(result).toEqual({
      overdueDueCount: 1,
      overdueKunnExtraCount: 1,
      urgentOverdueCount: 2,
      urgentOverdueAmount: 155_000_000,
      upcomingDueCount: 1,
      upcomingKunnExtraCount: 1,
      upcomingCount: 2,
      upcomingAmount: 94_000_000,
      expiringCollateralCount: 1,
      expiringCollateralVal: 1_000_000_000,
    });
  });
});
