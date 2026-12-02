import { describe, it, expect, vi } from 'vitest';
import type { AlertSnapshot } from '../../reports/alertData';
import type { KqkdRecord } from '../../../types/businessResult';
import {
  TEN_CONG_CU_BAO_CAO,
  dinhDangKqkdChoAi,
  taoCongCuDocBaoCao,
} from '../tools/docBaoCaoHeThong';

const kqkdRecord = (): KqkdRecord => ({
  version: 3,
  updatedAt: '2026-12-01T08:00:00Z',
  sheet: {
    title: 'BÁO CÁO KQKD',
    subtitle: '',
    unitNote: 'Triệu đồng',
    columns: [
      { id: 'c1', kind: 'value', label: '31/10' },
      { id: 'c2', kind: 'value', label: '25/11' },
      { id: 'd1', kind: 'diff', label: '+/- tuần', minuend: 'c2', subtrahend: 'c1' },
      { id: 'p1', kind: 'value', label: 'KH 2026' },
      { id: 'g1', kind: 'gap', label: 'GAP 2026', plan: 'p1' },
    ],
    rows: [
      { id: 'duNo', label: 'Dư nợ', unit: 'Triệu đồng', sub: false, cumulative: false, values: { c1: 349899, c2: 331682, p1: 500000 } },
      { id: 'thuPhi', label: 'Thu phí', unit: 'Triệu đồng', sub: false, cumulative: true, values: { c1: 10, c2: 15, p1: 50 } },
    ],
  },
});

const emptySnapshot = (): AlertSnapshot => ({
  today: '2026-12-02',
  customers: [
    {
      Id: 1,
      FullName: 'Nguyễn Văn An',
      CifKh: 'CIF001',
      NationalId: '001090000001',
      Phone: '0901000001',
      MaritalStatus: 'single',
    },
  ],
  contracts: [
    {
      Id: 10,
      CustomerId: 1,
      CreditContractId: 100,
      ContractNumber: 'KUNN-01',
      ContractType: 0,
      LoanMethod: 'Hạn mức tín dụng',
      LoanAmount: 500_000_000,
      CurrentBalance: 500_000_000,
      InterestRate: 8.5,
      DisbursementDate: '2026-11-01',
      KunnDueDate: '2026-12-05',
      IsSettled: false,
      DebtGroup: 1,
    } as AlertSnapshot['contracts'][number],
  ],
  creditContracts: [
    {
      Id: 100,
      CustomerId: 1,
      HdtdNumber: 'HDTD-01',
      CreditLimit: 1_000_000_000,
      ContractStartDate: '2026-01-01',
      ContractEndDate: '2026-12-15',
    } as AlertSnapshot['creditContracts'][number],
  ],
  collaterals: [],
  periods: [
    {
      Id: 90,
      ContractId: 10,
      PeriodNumber: 1,
      DueDate: '2026-12-03',
      TotalAmount: 15_000_000,
      IsPaid: false,
    },
  ],
  paidPrincipalMap: { 10: 0 },
});

describe('docTrungTamBaoCao', () => {
  it('từ chối đọc khi tài khoản không có quyền xem Trung tâm báo cáo', async () => {
    const fetchKqkd = vi.fn();
    const loadAlerts = vi.fn();
    const tool = taoCongCuDocBaoCao({ canReadReports: false, fetchKqkd, loadAlerts })[TEN_CONG_CU_BAO_CAO];

    const res = (await tool({ phanMuc: 'tat-ca' })) as Record<string, unknown>;
    expect(String(res.khongCoQuyen)).toContain('chưa được cấp quyền');
    expect(fetchKqkd).not.toHaveBeenCalled();
    expect(loadAlerts).not.toHaveBeenCalled();
  });

  it('tính đúng giá trị diff và GAP cho bảng KQKD và lọc theo tuKhoa', async () => {
    const text = dinhDangKqkdChoAi(kqkdRecord(), 'dư nợ');
    expect(text).toContain('Dư nợ');
    expect(text).toContain('(18.217)');
    expect(text).toContain('168.318');
    expect(text).not.toContain('Thu phí');
  });

  it('phanMuc kqkd chỉ gọi fetchKqkd, không nạp snapshot danh mục', async () => {
    const fetchKqkd = vi.fn(async () => kqkdRecord());
    const loadAlerts = vi.fn();
    const tool = taoCongCuDocBaoCao({ canReadReports: true, fetchKqkd, loadAlerts })[TEN_CONG_CU_BAO_CAO];

    const res = (await tool({ phanMuc: 'kqkd' })) as { phanMuc: string; noiDung: string };
    expect(res.phanMuc).toBe('kqkd');
    expect(res.noiDung).toContain('BÁO CÁO KQKD');
    expect(fetchKqkd).toHaveBeenCalledTimes(1);
    expect(loadAlerts).not.toHaveBeenCalled();
  });

  it('phanMuc tat-ca gộp đủ theo dõi đến hạn, danh mục đang vay và KQKD với 1 lần nạp snapshot', async () => {
    const fetchKqkd = vi.fn(async () => kqkdRecord());
    const loadAlerts = vi.fn(async () => emptySnapshot());
    const tool = taoCongCuDocBaoCao({
      canReadReports: true,
      today: () => '2026-12-02',
      fetchKqkd,
      loadAlerts,
    })[TEN_CONG_CU_BAO_CAO];

    const res = (await tool({})) as { trang: string; phanMuc: string; noiDung: string };
    expect(res.trang).toBe('/tools/reports');
    expect(res.phanMuc).toBe('tat-ca');
    expect(loadAlerts).toHaveBeenCalledTimes(1);
    expect(fetchKqkd).toHaveBeenCalledTimes(1);
    expect(res.noiDung).toContain('Theo dõi đến hạn');
    expect(res.noiDung).toContain('KUNN-01');
    expect(res.noiDung).toContain('Danh mục đang vay & huy động');
    expect(res.noiDung).toContain('Vay có TSBĐ');
    expect(res.noiDung).toContain('BÁO CÁO KQKD');
  });
});
