// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';

vi.mock('../../lib/api', () => ({
  fetchMortgageContractsAPI: async () => [],
  fetchCollateralsAPI: async () => [],
  fetchCustomersAPI: async () => [],
  fetchContractsAPI: async () => [],
  fetchAllCreditContractsAPI: async () => [],
  saveCollateralAPI: async () => ({}),
  deleteCollateralAPI: async () => {},
}));

import { useCollateralController } from '../useCollateralController';
import { appraisalExpiryDate } from '../../lib/collateralMath';
import { fmtDate } from '../../lib/utils';
import type { Collateral } from '../../types';

afterEach(cleanup);

describe('ngày hết hạn định giá trên form TSBĐ', () => {
  it('cộng tháng chặn ở ngày cuối tháng, khớp với danh sách', async () => {
    let ctl: ReturnType<typeof useCollateralController> | null = null;
    function Probe() {
      ctl = useCollateralController();
      return <span data-testid="exp">{ctl.inputAppraisalExpiryDate}</span>;
    }
    render(
      <MemoryRouter initialEntries={['/collaterals']}>
        <Routes><Route path="/collaterals" element={<Probe />} /></Routes>
      </MemoryRouter>
    );
    act(() => {
      ctl!.setInputAppraisalDate('2026-01-31');
      ctl!.setInputAppraisalTenorMonths(1);
    });
    const listValue = appraisalExpiryDate({ AppraisalDate: '2026-01-31', AppraisalTenorMonths: 1 } as Collateral);
    expect(listValue).toBe('2026-02-28');
    await waitFor(() => expect(screen.getByTestId('exp').textContent).toBe(fmtDate('2026-02-28')));
  });
});
