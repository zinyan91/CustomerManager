// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  fetchContracts: vi.fn(),
  fetchCollaterals: vi.fn(),
  fetchCustomers: vi.fn(),
  fetchRecords: vi.fn(),
  saveRecord: vi.fn(),
  saveAppraisal: vi.fn(),
  navigateCustomer: vi.fn(),
}));

vi.mock('../../../hooks/useSelectedCustomerId', () => ({
  useSelectedCustomerId: () => null,
  useCustomerNavigate: () => mocks.navigateCustomer,
}));

vi.mock('../../../lib/api', () => ({
  fetchContractsStrictAPI: mocks.fetchContracts,
  fetchCollateralsStrictAPI: mocks.fetchCollaterals,
  fetchCustomersStrictAPI: mocks.fetchCustomers,
  fetchPostLoanControlRecordsAPI: mocks.fetchRecords,
  savePostLoanControlRecordAPI: mocks.saveRecord,
  saveCollateralAppraisalAPI: mocks.saveAppraisal,
}));

import { PostLoanControlView } from '../PostLoanControlView';
import { isRestrictedAsset, isLtvException } from '../../../lib/collateralMath';

beforeEach(() => {
  mocks.fetchContracts.mockReset().mockResolvedValue([
    {
      Id: 100,
      CustomerId: 1,
      ContractNumber: 'HD01/GNN-01',
      ContractType: 1,
      DisbursementDate: '2025-01-15',
      CollateralIds: '10',
      IsSettled: false,
    },
  ]);
  mocks.fetchCustomers.mockReset().mockResolvedValue([
    { Id: 1, FullName: 'Nguyễn Văn A', CifKh: '001' },
  ]);
  mocks.fetchRecords.mockReset().mockResolvedValue([]);
  mocks.saveRecord.mockReset().mockResolvedValue({ Id: 1 });
  mocks.saveAppraisal.mockReset().mockResolvedValue({ Id: 99 });
});

afterEach(cleanup);

describe('PostLoanControlView — định giá lại tài sản trong Kiểm soát sau vay', () => {
  it.each([
    'Hạn chế nhận TS',
    'BĐS - Hạn chế nhận TS',
  ])('mở và lưu định giá lại cho "%s" giữ nguyên loại hạn chế nhận và LTV 0%', async (assetType) => {
    mocks.fetchCollaterals.mockReset().mockResolvedValue([
      {
        Id: 10,
        CustomerId: 1,
        AssetCode: 'TS-HC',
        AssetType: assetType,
        AppraisedValue: 2_000_000_000,
        LtvPercent: 0,
        AppraisalDate: '2025-01-15',
        AppraisalTenorMonths: 12,
      },
    ]);

    render(<PostLoanControlView />);

    await screen.findByText(/DANH SÁCH ĐỢT KIỂM SOÁT/);
    fireEvent.click(screen.getByRole('button', { name: 'Hiện trạng tài sản' }));

    const recordButtons = await screen.findAllByRole('button', { name: 'Ghi nhận' });
    fireEvent.click(recordButtons[0]);

    const reappraiseCheckbox = await screen.findByLabelText(/Định giá lại tài sản/);
    fireEvent.click(reappraiseCheckbox);

    const assetTypeSelect = screen.getByLabelText('Xếp loại') as HTMLSelectElement;
    expect(assetTypeSelect.value).toBe('Hạn chế nhận TS');
    expect(screen.getByText('0%')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Lưu kết quả' }));

    await waitFor(() => expect(mocks.saveAppraisal).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.saveRecord).toHaveBeenCalledTimes(1));
    const saved = mocks.saveAppraisal.mock.calls[0][0];
    expect(saved).toMatchObject({
      CollateralId: 10,
      AssetType: 'Hạn chế nhận TS',
      LtvPercent: 0,
      AppraisedValue: 2_000_000_000,
    });
    expect(isRestrictedAsset(saved.AssetType)).toBe(true);
    expect(isLtvException({ AssetType: saved.AssetType, LtvPercent: saved.LtvPercent })).toBe(false);
    expect(isLtvException({ AssetType: saved.AssetType, LtvPercent: 50 })).toBe(true);
  });

  it('mở và lưu định giá lại cho tài sản phi BĐS giữ đúng option chuẩn và LTV', async () => {
    mocks.fetchCollaterals.mockReset().mockResolvedValue([
      {
        Id: 10,
        CustomerId: 1,
        AssetCode: 'TS-XE',
        AssetType: 'Phương tiện vận tải',
        AppraisedValue: 1_000_000_000,
        LtvPercent: 70,
        AppraisalDate: '2025-01-15',
        AppraisalTenorMonths: 12,
      },
    ]);

    render(<PostLoanControlView />);

    await screen.findByText(/DANH SÁCH ĐỢT KIỂM SOÁT/);
    fireEvent.click(screen.getByRole('button', { name: 'Hiện trạng tài sản' }));

    const recordButtons = await screen.findAllByRole('button', { name: 'Ghi nhận' });
    fireEvent.click(recordButtons[0]);

    fireEvent.click(await screen.findByLabelText(/Định giá lại tài sản/));

    const assetTypeSelect = screen.getByLabelText('Xếp loại') as HTMLSelectElement;
    expect(assetTypeSelect.value).toBe('Phương tiện vận tải (Ô tô, Xe nâng...)');
    expect(screen.getByText('70%')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Lưu kết quả' }));

    await waitFor(() => expect(mocks.saveAppraisal).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.saveRecord).toHaveBeenCalledTimes(1));
    expect(mocks.saveAppraisal.mock.calls[0][0]).toMatchObject({
      CollateralId: 10,
      AssetType: 'Phương tiện vận tải (Ô tô, Xe nâng...)',
      LtvPercent: 70,
      AppraisedValue: 1_000_000_000,
    });
  });

  it('báo lỗi rõ khi API strict ném lỗi thay vì hiển thị 0 đợt kiểm soát', async () => {
    mocks.fetchContracts.mockReset().mockRejectedValue(new Error('Mất kết nối CSDL'));
    mocks.fetchCollaterals.mockReset().mockResolvedValue([]);

    render(<PostLoanControlView />);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Mất kết nối CSDL');
    expect(screen.queryByText(/DANH SÁCH ĐỢT KIỂM SOÁT/)).toBeNull();
  });
});
