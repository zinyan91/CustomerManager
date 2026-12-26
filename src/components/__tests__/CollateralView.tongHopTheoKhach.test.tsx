// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { CollateralView } from '../views/CollateralView';
import { loadFormatSettings, saveFormatSettings } from '../../lib/formatSettings';
import type { ArchiveAppraisalDraft } from '../../lib/appraisalArchive';
const saveCollateral = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('../../lib/api/customerClassificationApi', () => ({ fetchCustomerClassificationAPI: async () => new Map() }));

vi.mock('../../lib/api', () => {
  const fetchContracts = async () => [];
  const fetchCollaterals = async () => ([
    {
      Id: 1, CustomerId: 55, AssetCode: 'TS-55', AssetType: 'BĐS - Loại 1',
      AppraisedValue: 1_000_000_000, LtvPercent: 80, AppraisalDate: '2026-01-01', AppraisalTenorMonths: 120,
    },
    {
      Id: 2, CustomerId: 77, AssetCode: 'TS-77', AssetType: 'BĐS - Loại 2',
      AppraisedValue: 2_000_000_000, LtvPercent: 70, AppraisalDate: '2026-01-01', AppraisalTenorMonths: 120,
    },
  ]);
  const fetchCustomers = async () => ([
    { Id: 55, FullName: 'Trần Thị B', CifKh: '900055' },
    { Id: 77, FullName: 'Lê Văn C', CifKh: '900077' },
    { Id: 99, FullName: 'Trần Văn D', CifKh: '900099' },
  ]);
  return {
    fetchMortgageContractsAPI: async () => [],
    fetchContractsAPI: fetchContracts,
    fetchContractsStrictAPI: fetchContracts,
    fetchAllCreditContractsAPI: async () => [],
    fetchCollateralsAPI: fetchCollaterals,
    fetchCollateralsStrictAPI: fetchCollaterals,
    fetchCustomersAPI: fetchCustomers,
    fetchCustomersStrictAPI: fetchCustomers,
    saveCollateralAPI: saveCollateral,
    deleteCollateralAPI: async () => {},
  };
});

function dungLenO(duongDan: string, draft?: ArchiveAppraisalDraft) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: duongDan, state: draft ? { archiveAppraisal: draft } : null }]}>
      <Routes>
        <Route path="/collaterals" element={<CollateralView />} />
        <Route path="/customers/:customerId/collaterals" element={<CollateralView />} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  saveCollateral.mockClear();
});

function coDong(text: string): boolean {
  return screen.queryAllByText((_content, node) =>
    node !== null && node.children.length === 0 && node.textContent === text
  ).length > 0;
}

describe('CollateralView tổng hợp theo khách', () => {
  it('điền kết quả quét và chỉ cập nhật khi người dùng lưu', async () => {
    dungLenO('/customers/55/collaterals', {
      customerId: 55, fileName: 'dinh-gia.pdf', assetCode: 'TS-55', assetType: 'Bất động sản đất ở', newAddress: 'Phường An Phú',
    });
    const save = await screen.findByRole('button', { name: 'CẬP NHẬT TÀI SẢN' });
    expect((screen.getByLabelText('Địa chỉ mới') as HTMLInputElement).value).toBe('Phường An Phú');
    expect((screen.getByRole('combobox', { name: 'Phân loại Tài sản bảo đảm' }) as HTMLSelectElement).value).toBe('BĐS - Loại 1');
    expect(saveCollateral).not.toHaveBeenCalled();
    fireEvent.click(save);
    await waitFor(() => expect(saveCollateral).toHaveBeenCalledWith(expect.objectContaining({
      Id: 1, CustomerId: 55, AssetType: 'BĐS - Loại 1', NewAddress: 'Phường An Phú', AppraisedValue: 1_000_000_000,
    })));
    expect(saveCollateral.mock.calls[0][0]).not.toHaveProperty('AppraisalDriveFileId');
  });
  it('tạo tài sản cho khách chưa có TSBĐ bằng dữ liệu đã quét', async () => {
    dungLenO('/customers/99/collaterals', {
      customerId: 99, fileName: 'dinh-gia.pdf', assetCode: 'TS-99',
      address: '72 Bạch Đằng', newAddress: 'Phường Bình Thạnh', appraisalDate: '2026-02-10',
      assetType: 'Loại 2', appraisedValue: 5_067_000_000, tenorMonths: 12,
    });
    await screen.findByText('dinh-gia.pdf');
    const assetType = screen.getByRole('combobox', { name: 'Phân loại Tài sản bảo đảm' }) as HTMLSelectElement;
    expect(assetType.value).toBe('Loại 2');
    expect(Array.from(assetType.options, option => option.value)).toEqual([
      'Loại 1', 'Loại 2', 'Loại 3', 'Loại 4', 'Hạn chế nhận TS', 'Tùy chỉnh LTV',
      'Phương tiện vận tải (Ô tô, Xe nâng...)', 'Máy móc thiết bị, Dây chuyền sản xuất', 'Hàng hóa, Vật tư kho',
      'Sổ tiết kiệm / Tiền gửi nội bộ', 'STK khác ngân hàng / Trái phiếu CP', 'Giấy tờ có giá khác',
      'Quyền tài sản / Quyền đòi nợ', 'Tài sản khác (Tùy chỉnh LTV)',
    ]);
    expect(assetType.querySelectorAll('optgroup')).toHaveLength(4);
    const save = await screen.findByRole('button', { name: /LƯU TÀI SẢN BẢO ĐẢM MỚI/ });
    expect((screen.getByLabelText('Địa chỉ mới') as HTMLInputElement).value).toBe('Phường Bình Thạnh');
    expect(saveCollateral).not.toHaveBeenCalled();
    fireEvent.click(save);
    await waitFor(() => expect(saveCollateral).toHaveBeenCalledWith(expect.objectContaining({
      Id: undefined, CustomerId: 99, AssetCode: 'TS-99', Address: '72 Bạch Đằng', NewAddress: 'Phường Bình Thạnh',
      AssetType: 'Loại 2', LtvPercent: 70, AppraisedValue: 5_067_000_000, AppraisalDate: '2026-02-10', AppraisalTenorMonths: 12, AppraisalExpiryDate: '2027-02-10',
    })));
    expect(saveCollateral.mock.calls[0][0]).not.toHaveProperty('AppraisalDriveFileId');
  });
  it('nhóm giá trị định giá khi nhập theo kiểu số đã chọn và có ô địa chỉ mới', async () => {
    const settings = loadFormatSettings();
    saveFormatSettings({ numberStyle: 'en', autoGroupMoneyInput: true });
    try {
      dungLenO('/collaterals');
      await waitFor(() => expect(coDong('2 tài sản')).toBe(true));
      const value = screen.getByLabelText(/Giá trị định giá \(VNĐ\)/) as HTMLInputElement;
      fireEvent.change(value, { target: { value: '5067000000' } });
      expect(value.value).toBe('5,067,000,000');
      const address = screen.getByLabelText('Địa chỉ mới') as HTMLInputElement;
      fireEvent.change(address, { target: { value: 'Phường An Phú' } });
      expect(address.value).toBe('Phường An Phú');
    } finally {
      saveFormatSettings(settings);
    }
  });
  it('đường phẳng: tổng hợp là của toàn bộ danh mục', async () => {
    dungLenO('/collaterals');
    await waitFor(() => expect(coDong('2 tài sản')).toBe(true));
    expect(coDong('3.000.000.000 VNĐ')).toBe(true);
    expect(coDong('2.200.000.000 VNĐ')).toBe(true);
  });

  it('đường lồng: tổng hợp chỉ là của khách đang chọn', async () => {
    dungLenO('/customers/55/collaterals');
    await waitFor(() => expect(coDong('1 tài sản')).toBe(true));
    expect(coDong('1.000.000.000 VNĐ')).toBe(true);
    expect(coDong('800.000.000 VNĐ')).toBe(true);
    expect(coDong('3.000.000.000 VNĐ')).toBe(false);
  });

  it('đường lồng: gõ tìm kiếm không thu hẹp tổng hợp', async () => {
    dungLenO('/customers/55/collaterals');
    await waitFor(() => expect(coDong('1 tài sản')).toBe(true));

    const oTimMaTS = screen.getByPlaceholderText(/mã tsbđ/i);
    fireEvent.change(oTimMaTS, { target: { value: 'khong-ton-tai' } });

    await waitFor(() => expect(screen.queryByText('TS-55')).toBeNull());
    expect(coDong('1 tài sản')).toBe(true);
    expect(coDong('1.000.000.000 VNĐ')).toBe(true);
  });
});
