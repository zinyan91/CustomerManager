// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { Collateral, Customer } from '../../../types';
import { CollateralTable } from '../CollateralTable';

afterEach(cleanup);

describe('CollateralTable — Med 5', () => {
  it('ưu tiên appraisalExpiryDate(c) trước AppraisalExpiryDate cũ và hiển thị NewAddress', () => {
    const customers: Customer[] = [{ Id: 1, CifKh: '001', FullName: 'Nguyễn A', MaritalStatus: '' }];
    const col: Collateral = {
      Id: 10,
      CustomerId: 1,
      AssetCode: 'GCN-10',
      AssetType: 'Loại 1',
      Address: 'Xã Cũ',
      NewAddress: 'Phường Mới',
      AppraisedValue: 1_000_000_000,
      LtvPercent: 80,
      AppraisalDate: '2026-03-01',
      AppraisalTenorMonths: 12,
      AppraisalExpiryDate: '2024-01-01',
    };

    render(
      <CollateralTable
        filteredCollaterals={[col]}
        paginatedCollaterals={[col]}
        customers={customers}
        selectedCollateral={null}
        handleSelectRow={vi.fn()}
        colPage={1}
        setColPage={vi.fn()}
        totalPages={1}
        onDelete={vi.fn()}
        deletingId={null}
        statusOf={() => 'valid'}
      />
    );

    expect(screen.getByText('01/03/2027')).toBeTruthy();
    expect(screen.queryByText('01/01/2024')).toBeNull();
    expect(screen.getByText('Mới: Phường Mới')).toBeTruthy();
  });
});
