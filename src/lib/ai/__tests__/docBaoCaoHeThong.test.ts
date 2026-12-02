import { describe, it, expect, vi } from 'vitest';
import type { AlertSnapshot } from '../../reports/alertData';
import type { KqkdRecord } from '../../../types/businessResult';
import type { DebtReport } from '../../../types/debtReport';
import { dinhDangBaoCaoNoChoAi } from '../tools/docBaoCaoNo';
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
      fetchDebtReports: async () => debtReports(),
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
    expect(res.noiDung).toContain('Chuyển nhóm nợ T10/2026 → T11/2026');
  });

  it('phanMuc bao-cao-no chỉ nạp báo cáo nợ', async () => {
    const fetchKqkd = vi.fn();
    const loadAlerts = vi.fn();
    const tool = taoCongCuDocBaoCao({ canReadReports: true, fetchKqkd, loadAlerts, fetchDebtReports: async () => debtReports() })[TEN_CONG_CU_BAO_CAO];
    const res = (await tool({ phanMuc: 'bao-cao-no' })) as { noiDung: string };
    expect(fetchKqkd).not.toHaveBeenCalled();
    expect(loadAlerts).not.toHaveBeenCalled();
    expect(res.noiDung).toContain('### Báo cáo nợ');
  });
});

const debtRow = (period: string, code: string, name: string, group: number, debt: number) => ({
  customerCode: code, customerName: name, selfGroup: group, cicGroup: group, totalDebt: debt,
  provisionThisMonth: debt / 100, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period,
});
const debtReports = (): DebtReport[] => [
  { period: '2026-10-31', fileName: 'a.xlsx', rows: [debtRow('2026-10-31', '001', 'Trần Đức An', 1, 1000), debtRow('2026-10-31', '002', 'Bình', 2, 500), debtRow('2026-10-31', '003', 'Cường', 1, 300)] },
  { period: '2026-11-30', fileName: 'b.xlsx', rows: [debtRow('2026-11-30', '001', 'Trần Đức An', 3, 900), debtRow('2026-11-30', '002', 'Bình', 2, 400), debtRow('2026-11-30', '004', 'Dũng', 1, 200)] },
];

describe('dinhDangBaoCaoNoChoAi', () => {
  it('chưa có kỳ nào thì nói rõ', () => {
    expect(dinhDangBaoCaoNoChoAi([])).toContain('Chưa có kỳ báo cáo nợ');
  });

  it('tóm tắt xu hướng, nợ xấu và chuyển nhóm so với kỳ trước', () => {
    const s = dinhDangBaoCaoNoChoAi(debtReports());
    expect(s).toContain('| T11/2026 | 3 | 1.500 | 400 | 900 | 60% |');
    expect(s).toContain('Chuyển nhóm xấu hơn: **1 KH**');
    expect(s).toContain('Khách hàng mới: **1 KH**');
    expect(s).toContain('Tổng: **2 KH**, dư nợ 1.300; hiện hữu 1 KH, mới vào nhóm 1 KH; 0 KH bị xếp nhóm theo CIC');
    expect(s).toContain('| 001 | Trần Đức An | 3 | 3 | Tự PL | 1 | Mới vào nhóm |');
    expect(s).toContain('Không còn dư nợ: **1 KH**, dư nợ T10/2026 300');
    expect(s).toContain('| 001 | Trần Đức An | 1 | 3 | 3 |');
  });

  it('tra một khách hàng qua các kỳ, không phân biệt dấu', () => {
    const s = dinhDangBaoCaoNoChoAi(debtReports(), 'tran duc');
    expect(s.split('| Trần Đức An |')).toHaveLength(3);
    expect(s).not.toContain('Bình');
  });
});
