import { describe, it, expect, vi } from 'vitest';
import type { AlertSnapshot } from '../../reports/alertData';
import type { KqkdRecord } from '../../../types/businessResult';
import type { DebtReport } from '../../../types/debtReport';
import { dinhDangBaoCaoNoChoAi } from '../tools/docBaoCaoNo';
import type { DisbursementReport } from '../../../types/disbursementReport';
import { dinhDangThuNoGiaiNganChoAi } from '../tools/docThuNoGiaiNgan';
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

  it.each([
    ['Hạn mức tín dụng', 'HMTD'],
    ['Cho vay từng lần', 'Từng lần'],
  ])('tra danh mục theo tên đầy đủ và tên gọn của %s', async (method, label) => {
    const snapshot = emptySnapshot();
    snapshot.contracts[0].LoanMethod = method;
    const tool = taoCongCuDocBaoCao({
      canReadReports: true,
      loadAlerts: async () => snapshot,
    })[TEN_CONG_CU_BAO_CAO];
    for (const tuKhoa of [label, method]) {
      const res = await tool({ phanMuc: 'danh-muc', tuKhoa }) as { noiDung: string };
      expect(res.noiDung).toContain(`| ${label} |`);
      expect(res.noiDung).toContain('KUNN-01');
    }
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
      fetchDisbursementReports: async () => disbursementReports(),
      fetchLoanOfficers: async () => ({}),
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
    expect(res.noiDung).toContain('### Thu nợ giải ngân');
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

  it('tra một khách hàng qua các kỳ, không phân biệt dấu và không phân biệt hoa thường mã KH', () => {
    const s = dinhDangBaoCaoNoChoAi(debtReports(), 'tran duc');
    expect(s.split('| Trần Đức An |')).toHaveLength(3);
    expect(s).not.toContain('Bình');

    const mixed: DebtReport[] = [
      { period: '2026-11-30', fileName: 'b.xlsx', rows: [debtRow('2026-11-30', 'CIF001', 'Trần Đức An', 1, 100)] },
    ];
    expect(dinhDangBaoCaoNoChoAi(mixed, 'cif001')).toContain('| CIF001 | Trần Đức An |');
  });

  it('xuHuong gộp theo khách hàng giống phân bố nhóm, không tính theo dòng thô', () => {
    const multiRow: DebtReport[] = [{
      period: '2026-11-30',
      fileName: 'm.xlsx',
      rows: [
        debtRow('2026-11-30', '001', 'An', 1, 100),
        debtRow('2026-11-30', '001', 'An', 3, 50),
        {
          customerCode: '002', customerName: 'Tất toán', selfGroup: null, cicGroup: null,
          totalDebt: 0, provisionThisMonth: 0, provisionLastMonth: 5, provisionDelta: -5,
          higherGroupLender: '', period: '2026-11-30',
        },
      ],
    }];
    const s = dinhDangBaoCaoNoChoAi(multiRow);
    expect(s).toContain('| T11/2026 | 1 | 150 | 0 | 150 | 100% |');
    expect(s).toContain('| 3 | 1 | 150 | 100% |');
  });
});

const dRow = (code: string, name: string, dau: number, cr: number, de: number, nv = '005331002') => ({
  customerCode: code, customerName: name, openingBalance: dau, disbursed: cr, collected: de, closingBalance: dau + cr - de,
  openDate: '2026-11-11', dueDate: '2027-05-11', limit: 0, loanType: 'TDCN', officerCode: nv,
});
const OFFICERS = { '005331002': 'NGUYỄN CHÍ CƯỜNG' };
const disbursementReports = (): DisbursementReport[] => [
  { period: '2026-11-30', fileName: 'x.xlsx', rows: [dRow('001', 'Phạm Ngọc Cảnh', 0, 150, 0), dRow('002', 'Bình', 200, 0, 200, ''), dRow('003', 'Cường', 1000, 0, 100)] },
];

describe('dinhDangThuNoGiaiNganChoAi', () => {
  it('chưa có kỳ nào thì nói rõ', () => {
    expect(dinhDangThuNoGiaiNganChoAi([])).toContain('Chưa có kỳ thu nợ giải ngân');
  });

  it('tổng theo kỳ, theo cán bộ, liệt kê giải ngân, tất toán, thu nợ một phần', () => {
    const s = dinhDangThuNoGiaiNganChoAi(disbursementReports(), '', OFFICERS);
    expect(s).toContain('| T11/2026 | 3 | 1.200 | 150 (1) | 300 | 1.050 | 1 |');
    expect(s).toContain('| NGUYỄN CHÍ CƯỜNG | 2 | 150 | 100 | 1.050 | 50 |');
    expect(s).toContain('| 11/05/2027 | NGUYỄN CHÍ CƯỜNG |');
    expect(s).toContain('#### Giải ngân T11/2026 (1 khoản)');
    expect(s).toContain('#### Tất toán T11/2026 (1 khoản)');
    expect(s).toContain('#### Thu nợ một phần T11/2026 (1 khoản)');
  });

  it('tra theo tên không dấu', () => {
    const s = dinhDangThuNoGiaiNganChoAi(disbursementReports(), 'pham ngoc');
    expect(s).toContain('| T11/2026 | 001 | Phạm Ngọc Cảnh |');
    expect(s).not.toContain('Bình');
  });

  it('tra theo tên hoặc mã cán bộ quản lý (kể cả khi đã có tên) và mã KH không phân biệt hoa thường', () => {
    const s = dinhDangThuNoGiaiNganChoAi(disbursementReports(), 'chi cuong', OFFICERS);
    expect(s).toContain('Phạm Ngọc Cảnh');
    expect(s).not.toContain('Bình');

    const byOfficerCode = dinhDangThuNoGiaiNganChoAi(disbursementReports(), '005331002', OFFICERS);
    expect(byOfficerCode).toContain('Phạm Ngọc Cảnh');
    expect(byOfficerCode).not.toContain('Bình');

    const mixed: DisbursementReport[] = [
      { period: '2026-11-30', fileName: 'x.xlsx', rows: [dRow('CIF001', 'Phạm Ngọc Cảnh', 0, 150, 0)] },
    ];
    expect(dinhDangThuNoGiaiNganChoAi(mixed, 'cif001', OFFICERS)).toContain('| T11/2026 | CIF001 | Phạm Ngọc Cảnh |');
  });

  it('công cụ: phanMuc thu-no-giai-ngan chỉ nạp thu nợ giải ngân', async () => {
    const fetchKqkd = vi.fn();
    const fetchDebtReports = vi.fn();
    const tool = taoCongCuDocBaoCao({
      canReadReports: true, fetchKqkd, loadAlerts: vi.fn(), fetchDebtReports, fetchDisbursementReports: async () => disbursementReports(),
      fetchLoanOfficers: async () => { throw new Error('mất mạng'); },
    })[TEN_CONG_CU_BAO_CAO];
    const res = (await tool({ phanMuc: 'thu-no-giai-ngan' })) as { noiDung: string };
    // Không đọc được danh mục cán bộ thì vẫn có báo cáo, cột cán bộ hiện mã.
    expect(res.noiDung).toContain('| 11/05/2027 | 005331002 |');
    expect(fetchKqkd).not.toHaveBeenCalled();
    expect(fetchDebtReports).not.toHaveBeenCalled();
    expect(res.noiDung).toContain('### Thu nợ giải ngân');
  });
});

it('đọc thu chi theo ngày chốt và giữ giá trị 0', async () => {
  const record = kqkdRecord();
  record.sheet.incomeReports = ['2026-11-30','2026-10-31'].map(day => ({
    day, unit:'PGD', code:'01', rows:[{label:'Thu',values:[0,null,-1]}],
  }));
  const tool = taoCongCuDocBaoCao({canReadReports:true,fetchKqkd:async () => record})[TEN_CONG_CU_BAO_CAO];
  const res = await tool({phanMuc:'thu-chi',tuKhoa:'2026-10-31'}) as {noiDung:string};
  expect(res.noiDung).toContain('Thu|0||-1');
  expect(res.noiDung).toContain('2026-10-31');
  expect(res.noiDung).not.toContain('2026-11-30');
});

it('Felix đọc cùng LNTT với bảng, không coi kỳ chưa có báo cáo là số 0', () => {
  const record = kqkdRecord();
  record.sheet.columns[0].label = '30/11/2026';
  record.sheet.columns[1].label = '24/12/2026';
  record.sheet.rows = [{ id: 'loiNhuan', label: 'Lợi nhuận', unit: 'Triệu đồng', sub: false,
    cumulative: false, values: { c1: 0, c2: 0, p1: 100 } }];
  record.sheet.incomeReports = [{ day: '2026-11-30', code: '2002', unit: '', rows: [
    { label: 'E. LN trước thuế TNDN', values: [...Array(11).fill(1_000_000), null, 11_000_000] },
  ] }];
  const answer = dinhDangKqkdChoAi(record);
  expect(answer).toContain('| LNTT lũy kế | Triệu đồng | 11 | - | - | - | 100 | - |');
  expect(answer).not.toContain('LNTT tháng');
  expect(answer).not.toContain('hoàn thành 0');
});

it('Felix chỉ đưa mốc mới nhất vào bảng tháng và giữ chênh lệch theo ngày', () => {
  const record = kqkdRecord();
  record.sheet.columns[0].label = '16/12/2026';
  record.sheet.columns[1].label = '17/12/2026';
  vi.useFakeTimers({ now: new Date(2026, 11, 17, 12) });
  let text: string;
  try {
    text = dinhDangKqkdChoAi(record, 'dư nợ');
  } finally {
    vi.useRealTimers();
  }
  expect(text).toContain('| ĐVT | 17/12/2026 | +/- tuần | +/- tháng | KH 2026 |');
  expect(text).toContain('16/12/2026 → 17/12/2026: -18217');
  expect(text.split('+/- tuần')).toHaveLength(2);
});
