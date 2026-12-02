import { describe, it, expect, vi } from 'vitest';
import type { Customer } from '../../../types';
import {
  TEN_CONG_CU_KHACH_HANG,
  taoCongCuKhachHang,
  type HoSo360KhachHang,
} from '../tools/traCuuKhachHang';

const kh1: Customer = {
  Id: 101,
  FullName: 'TRẦN MINH ĐỨC',
  CifKh: 'CIF888111',
  NationalId: '079091000123',
  Phone: '0909888777',
  Address: 'Quận 3, TP.HCM',
  MaritalStatus: 'married',
  SpouseName: 'LÊ THỊ HOA',
  KhlqRelationship: 'Vợ / Chồng',
  MonthlyIncome: 45_000_000,
  CreditRating: 'AA',
};

const kh2: Customer = {
  Id: 102,
  FullName: 'NGUYỄN THỊ LAN',
  CifKh: 'CIF888222',
  NationalId: '079092000456',
  Phone: '0912333444',
  MaritalStatus: 'single',
  ArchivedAt: '2026-10-01T00:00:00Z',
};

const hoSo101: HoSo360KhachHang = {
  customer: kh1,
  creditContracts: [
    {
      Id: 1,
      CustomerId: 101,
      HdtdNumber: 'HĐTD-2026-01',
      LoanMethod: 'Hạn mức tín dụng',
      ContractAmount: 3_000_000_000,
      ContractStartDate: '2026-01-10',
      ContractEndDate: '2027-01-10',
      IsClosed: false,
    },
  ],
  kunns: [
    {
      Id: 11,
      CustomerId: 101,
      CreditContractId: 1,
      ContractNumber: 'HĐTD-2026-01/GNN-01',
      ContractType: 0,
      LoanMethod: 'Hạn mức tín dụng',
      LoanAmount: 1_500_000_000,
      CurrentBalance: 1_500_000_000,
      InterestRate: 7.8,
      DisbursementDate: '2026-05-01',
      KunnDueDate: '2026-12-20',
      DebtGroup: 1,
      IsSettled: false,
    },
  ],
  paidPrincipal: { 11: 300_000_000 },
  overdueSchedules: [],
  collaterals: [
    {
      Id: 5,
      CustomerId: 101,
      AssetCode: 'TSĐB-005',
      AssetType: 'Bất động sản đất ở',
      AppraisedValue: 5_000_000_000,
      LtvPercent: 70,
      Address: '12 Lê Văn Sỹ',
    },
  ],
  mortgages: [
    {
      Id: 7,
      CustomerId: 101,
      MortgageNumber: 'HĐTC-2026-01',
      SignedDate: '2026-01-10',
      MaxSecuredAmount: 3_500_000_000,
      IsReleased: false,
      CollateralIds: [5],
      CreditContractIds: [1],
    },
  ],
  cards: [
    {
      Id: 9,
      CustomerId: 101,
      CardContractNumber: 'CARD-09',
      CardHolderSide: 'KH',
      CardProducts: 'Visa Platinum',
      GrantedLimit: 100_000_000,
      IsClosed: false,
    },
  ],
  pledge: { loans: [], books: [], links: [], repayments: [] },
};

describe('traCuuKhachHang', () => {
  it('từ chối khi tài khoản không có quyền module Tín dụng', async () => {
    const fetchCustomers = vi.fn();
    const tool = taoCongCuKhachHang({ canReadCustomers: false, fetchCustomers })[TEN_CONG_CU_KHACH_HANG];

    const res = (await tool({})) as Record<string, unknown>;
    expect(String(res.khongCoQuyen)).toContain('chưa được cấp quyền');
    expect(fetchCustomers).not.toHaveBeenCalled();
  });

  it('khi tệp khách hàng trống: báo trống đúng sự thật, không dùng khách hàng mockup', async () => {
    const tool = taoCongCuKhachHang({
      canReadCustomers: true,
      fetchCustomers: async () => [],
    })[TEN_CONG_CU_KHACH_HANG];

    const res = (await tool({})) as { tongKhachHangHeThong: number; noiDung: string };
    expect(res.tongKhachHangHeThong).toBe(0);
    expect(res.noiDung).toContain('Chưa có khách hàng nào');
    expect(res.noiDung).not.toContain('Á CHÂU');
  });

  it('liệt kê danh sách khách hàng thật theo trạng thái', async () => {
    const tool = taoCongCuKhachHang({
      canReadCustomers: true,
      fetchCustomers: async () => [kh1, kh2],
    })[TEN_CONG_CU_KHACH_HANG];

    const activeRes = (await tool({})) as { soLuongKhop: number; noiDung: string };
    expect(activeRes.soLuongKhop).toBe(1);
    expect(activeRes.noiDung).toContain('TRẦN MINH ĐỨC');
    expect(activeRes.noiDung).not.toContain('NGUYỄN THỊ LAN');

    const allRes = (await tool({ trangThai: 'ALL' })) as { soLuongKhop: number; noiDung: string };
    expect(allRes.soLuongKhop).toBe(2);
    expect(allRes.noiDung).toContain('NGUYỄN THỊ LAN');
  });

  it('tìm không dấu hoặc theo CIF trả về đầy đủ hồ sơ 360° thật', async () => {
    const fetchCustomer360 = vi.fn(async () => hoSo101);
    const tool = taoCongCuKhachHang({
      canReadCustomers: true,
      today: () => '2026-12-02',
      fetchCustomers: async () => [kh1, kh2],
      fetchCustomer360,
    })[TEN_CONG_CU_KHACH_HANG];

    const res = (await tool({ tuKhoa: 'tran minh duc' })) as { soLuongKhop: number; noiDung: string };
    expect(res.soLuongKhop).toBe(1);
    expect(fetchCustomer360).toHaveBeenCalledTimes(1);
    expect(res.noiDung).toContain('CIF888111');
    expect(res.noiDung).toContain('HĐTD-2026-01');
    expect(res.noiDung).toContain('HĐTD-2026-01/GNN-01');
    expect(res.noiDung).toContain('TSĐB-005');
    expect(res.noiDung).toContain('HĐTC-2026-01');
    expect(res.noiDung).toContain('CARD-09');
  });
});
