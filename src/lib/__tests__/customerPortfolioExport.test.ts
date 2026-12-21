import { describe, it, expect } from 'vitest';
import type { Customer, LoanContract, CreditContract, Collateral } from '../../types';
import {
  isKunnActiveDebt,
  buildActivePortfolioData,
  formatAppraisalDaysRemaining,
  type CustomerPortfolioExportParams,
} from '../customerPortfolioExport';
import { buildLoanPortfolioTables } from '../reports/loanPortfolioTables';
import { buildLoanPortfolioWorkbook, loanPortfolioFileName } from '../reports/loanPortfolioWorkbook';

const generateCustomerPortfolioWorkbook = (params: CustomerPortfolioExportParams, filter?: 'all' | 'group1' | 'group2to5') =>
  buildLoanPortfolioWorkbook(buildLoanPortfolioTables(params, filter));

const mockCustomers: Customer[] = [
  {
    Id: 1,
    CifKh: 'CIF001',
    CifKhlq: 'CIFLQ001',
    FullName: 'Nguyễn Văn A',
    SpouseName: 'Trần Thị B',
    MaritalStatus: 'Đã kết hôn',
  },
  {
    Id: 2,
    CifKh: 'CIF002',
    FullName: 'Lê Văn C (Đã tất toán hết)',
    MaritalStatus: 'Độc thân',
  },
];

const mockCreditContracts: CreditContract[] = [
  {
    Id: 10,
    CustomerId: 1,
    HdtdNumber: '2026/HĐTD/001',
    ContractAmount: 500_000_000,
    ContractStartDate: '2026-01-01',
    ContractEndDate: '2027-01-01',
    LoanTenorMonths: 12,
    CollateralIds: '101',
  },
];

const mockContracts: LoanContract[] = [
  {
    Id: 101,
    CustomerId: 1,
    CreditContractId: 10,
    ContractNumber: 'KUNN-01',
    ContractType: 0,
    LoanMethod: 'Hạn mức tín dụng',
    LoanAmount: 200_000_000,
    CurrentBalance: 150_000_000,
    InterestRate: 0.10,
    DisbursementDate: '2026-02-01',
    KunnTenor: '6 tháng',
    KunnDueDate: '2026-08-01',
    IsSettled: false,
  },
  {
    Id: 102,
    CustomerId: 2,
    ContractNumber: 'KUNN-02-SETTLED',
    ContractType: 1,
    LoanAmount: 100_000_000,
    CurrentBalance: 0,
    IsSettled: true,
  },
];

const mockCollaterals: Collateral[] = [
  {
    Id: 101,
    CustomerId: 1,
    AssetCode: 'TS-BDS-01',
    Address: '123 Đường Nguyễn Trãi, Hà Nội',
    AppraisedValue: 800_000_000,
    AssetType: 'BĐS - Loại 1',
    AppraisalDate: '2026-01-15',
    AppraisalTenorMonths: 12,
  },
];

describe('customerPortfolioExport', () => {
  describe('isKunnActiveDebt', () => {
    it('nhận diện đúng KUNN đang lưu nợ và KUNN đã tất toán', () => {
      expect(isKunnActiveDebt(mockContracts[0])).toBe(true);
      expect(isKunnActiveDebt(mockContracts[1])).toBe(false);
      expect(isKunnActiveDebt({ ...mockContracts[0], CurrentBalance: 0 })).toBe(false);
    });
  });

  describe('buildActivePortfolioData', () => {
    it('loại trừ 100% khách hàng đã tất toán và khớp nối thông tin chính xác', () => {
      const data = buildActivePortfolioData({
        customers: mockCustomers,
        contracts: mockContracts,
        creditContracts: mockCreditContracts,
        collaterals: mockCollaterals,
      });

      // Chỉ còn lại khách hàng 1 (Nguyễn Văn A), loại bỏ hoàn toàn khách hàng 2
      expect(data.length).toBe(1);
      const row = data[0];
      expect(row.customer.FullName).toBe('Nguyễn Văn A');
      expect(row.customer.CifKh).toBe('CIF001');
      expect(row.customer.CifKhlq).toBe('CIFLQ001');
      expect(row.customer.SpouseName).toBe('Trần Thị B');

      // Khoản vay
      expect(row.kunn.ContractNumber).toBe('KUNN-01');
      expect(row.masterHdtdNumber).toBe('2026/HĐTD/001');
      expect(row.grantedLimit).toBe(500_000_000);
      expect(row.principalAmount).toBe(200_000_000);
      expect(row.currentBalance).toBe(150_000_000);
      expect(row.interestRatePercent).toBe(10);
      expect(row.disbursementDate).toBe('2026-02-01');
      expect(row.kunnTenor).toBe('6 tháng');
      expect(row.kunnDueDate).toBe('2026-08-01');

      // TSBĐ khớp nối
      expect(row.matchedCollaterals.length).toBe(1);
      expect(row.matchedCollaterals[0].AssetCode).toBe('TS-BDS-01');
      expect(row.matchedCollaterals[0].AppraisedValue).toBe(800_000_000);
    });

    it('loại trừ khách hàng đã lưu trữ (ArchivedAt != null) khỏi danh mục đang vay', () => {
      const data = buildActivePortfolioData({
        customers: mockCustomers.map(c => c.Id === 1 ? { ...c, ArchivedAt: '2026-10-01T00:00:00Z' } : c),
        contracts: mockContracts,
        creditContracts: mockCreditContracts,
        collaterals: mockCollaterals,
      });
      expect(data).toHaveLength(0);
    });
  });

  describe('formatAppraisalDaysRemaining', () => {
    it('tính số ngày còn lại khi chưa hết hạn', () => {
      const col: Collateral = {
        Id: 1,
        CustomerId: 1,
        AppraisalDate: '2026-01-01',
        AppraisalTenorMonths: 12, // Hết hạn ngày 2027-01-01
      };
      const res = formatAppraisalDaysRemaining(col, '2026-06-01');
      expect(res.daysRemainingLabel).toContain('Còn');
      expect(res.expiryDate).toBe('01/01/2027');
    });

    it('tính số ngày quá hạn khi đã hết hạn', () => {
      const col: Collateral = {
        Id: 1,
        CustomerId: 1,
        AppraisalDate: '2025-01-01',
        AppraisalTenorMonths: 12, // Hết hạn ngày 2026-01-01
      };
      const res = formatAppraisalDaysRemaining(col, '2026-06-01');
      expect(res.daysRemainingLabel).toContain('Quá hạn');
    });

    it('xử lý an toàn khi không có ngày định giá', () => {
      const col: Collateral = { Id: 1, CustomerId: 1 };
      const res = formatAppraisalDaysRemaining(col, '2026-06-01');
      expect(res.daysRemainingLabel).toBe('Chưa có ngày ĐG');
      expect(res.expiryDate).toBe('—');
    });
  });

  describe('generateCustomerPortfolioWorkbook', () => {
    it('tạo thành công binary XLSX bytes chứa đầy đủ các sheet', () => {
      const bytes = generateCustomerPortfolioWorkbook({
        customers: mockCustomers,
        contracts: mockContracts,
        creditContracts: mockCreditContracts,
        collaterals: mockCollaterals,
      });

      expect(bytes).toBeInstanceOf(Uint8Array);
      expect(bytes.length).toBeGreaterThan(500);
    });

    it('tách bốn sheet: vay có TSBĐ, ma trận KUNN–TSBĐ, vay cầm cố, huy động; không còn cột KHLQ', () => {
      const text = new TextDecoder().decode(generateCustomerPortfolioWorkbook({
        customers: mockCustomers,
        contracts: mockContracts,
        creditContracts: mockCreditContracts,
        collaterals: mockCollaterals,
        pledge: {
          loans: [{
            Id: 7, CustomerId: 1, ContractNumber: 'CC-07', Amount: 90_000_000, InterestRate: 6.5,
            DisbursementDate: '2026-09-01', DueDate: '2026-12-01', LoanPurpose: null, IsClosed: false,
            ClosedDate: null, ClosedHow: null, LegacyCreditContractId: null, LegacyLoanContractId: null,
            Note: null, CreatedAt: '2026-09-01',
          }],
          links: [{ Id: 1, PledgeLoanId: 7, SavingsBookId: 5, PrincipalCovered: 90_000_000, ReleasedDate: null }],
          repayments: [],
          books: [{
            Id: 5, CustomerId: 1, BookNumber: 'STK-0005', DepositType: 'tg_vnd', Currency: 'VND', ExchangeRate: null,
            Amount: 100_000_000, InterestRate: 5.2, OpenDate: '2026-06-01', Tenor: 6, TenorUnit: 'thang',
            MaturityDate: null, InterestPaymentMethod: 'end_term', PaidInterest: 0, IsClosed: false,
            ClosedDate: null, ClosingInterest: null, MovedFromCollateralId: null, Note: null, CreatedAt: '2026-06-01',
          }],
        },
      }));
      for (const name of ['Vay_Co_TSBD', 'Chi_Tiet_KUNN_TSBD', 'Vay_Cam_Co', 'Huy_Dong']) {
        expect(text).toContain(`name="${name}"`);
      }
      expect(text).not.toContain('KHLQ');
      expect(text).not.toContain('CIFLQ001');
      expect(text).not.toContain('Trần Thị B');
      expect(text).toContain('CC-07');
      expect(text).toContain('STK-0005');
    });
  });
});

const PLEDGE_BUNDLE = {
  loans: [{
    Id: 7, CustomerId: 1, ContractNumber: 'CC-07', Amount: 90_000_000, InterestRate: 6.5,
    DisbursementDate: '2026-09-01', DueDate: '2026-12-01', LoanPurpose: null, IsClosed: false,
    ClosedDate: null, ClosedHow: null, LegacyCreditContractId: null, LegacyLoanContractId: null,
    Note: null, CreatedAt: '2026-09-01',
  }],
  links: [],
  repayments: [],
  books: [{
    Id: 5, CustomerId: 1, BookNumber: 'STK-0005', DepositType: 'tg_vnd', Currency: 'VND', ExchangeRate: null,
    Amount: 100_000_000, InterestRate: 5.2, OpenDate: '2026-06-01', Tenor: 6, TenorUnit: 'thang',
    MaturityDate: null, InterestPaymentMethod: 'end_term', PaidInterest: 0, IsClosed: false,
    ClosedDate: null, ClosingInterest: null, MovedFromCollateralId: null, Note: null, CreatedAt: '2026-06-01',
  }],
} as unknown as CustomerPortfolioExportParams['pledge'];

const baseParams = (extra: Partial<CustomerPortfolioExportParams> = {}): CustomerPortfolioExportParams => ({
  customers: mockCustomers,
  contracts: mockContracts,
  creditContracts: mockCreditContracts,
  collaterals: mockCollaterals,
  todayStr: '2026-07-28',
  pledge: PLEDGE_BUNDLE,
  ...extra,
});

const col = (table: ReturnType<typeof buildLoanPortfolioTables>[number], header: string) =>
  table.columns.findIndex(c => c.header === header);

describe('danh mục đang vay — nhóm nợ, lọc, tô màu, cố định cột', () => {
  it('nhóm nợ lấy mức cao hơn giữa nhóm đã ghi và số ngày quá hạn của kỳ chưa trả', () => {
    const quaHan = buildActivePortfolioData(baseParams({
      pledge: undefined,
      periods: [{ Id: 1, ContractId: 101, PeriodNumber: 3, DueDate: '2026-07-01', TotalAmount: 1, IsPaid: false }],
    }));
    expect(quaHan[0].debtGroup).toBe(2);
    const daGhi = buildActivePortfolioData(baseParams({ pledge: undefined, contracts: [{ ...mockContracts[0], DebtGroup: 3 }] }));
    expect(daGhi[0].debtGroup).toBe(3);
  });

  it('bảng có cột Nhóm nợ ngay sau Họ tên KH, ba cột đầu là STT, Mã CIF, Họ tên', () => {
    const [secured, matrix, pledge] = buildLoanPortfolioTables(baseParams());
    for (const t of [secured, matrix, pledge]) {
      expect(t.columns.slice(0, 4).map(c => c.header)).toEqual(['STT', 'Mã CIF KH', 'Họ tên KH', 'Nhóm nợ']);
    }
    expect(secured.rows[0][col(secured, 'Nhóm nợ')].value).toBe(1);
  });

  it('lọc nhóm 2–5 bỏ khoản nhóm 1 và bỏ sheet Huy động; nhóm 1 giữ khoản nhóm 1', () => {
    const all = buildLoanPortfolioTables(baseParams());
    expect(all.map(t => t.id)).toEqual(['secured', 'matrix', 'pledge', 'deposit']);
    const g25 = buildLoanPortfolioTables(baseParams(), 'group2to5');
    expect(g25.map(t => t.id)).toEqual(['secured', 'matrix', 'pledge']);
    expect(g25.every(t => t.rows.length === 0)).toBe(true);
    const g1 = buildLoanPortfolioTables(baseParams(), 'group1');
    expect(g1.find(t => t.id === 'secured')!.rows).toHaveLength(1);
    expect(g1.find(t => t.id === 'pledge')!.rows).toHaveLength(1);
  });

  it('tô màu theo luật dashboard: KUNN còn 4 ngày vàng, HĐTD còn 157 ngày xanh, định giá hết hạn đỏ', () => {
    const [secured] = buildLoanPortfolioTables(baseParams());
    const row = secured.rows[0];
    expect(row[col(secured, 'Ngày kết thúc GNN')].tone).toBe('warn');
    expect(row[col(secured, 'Ngày kết thúc HĐTD')].tone).toBe('pos');
    expect(buildLoanPortfolioTables(baseParams({ todayStr: '2027-02-01' }))[0]
      .rows[0][col(secured, 'Số ngày còn lại')].tone).toBe('neg');
    expect(row[col(secured, 'Dư nợ hiện hữu (VNĐ)')].tone).toBeNull();
  });

  it('file Excel cố định 1 hàng tiêu đề + 3 cột đầu và tô nền ô theo màu', () => {
    const text = new TextDecoder().decode(generateCustomerPortfolioWorkbook(baseParams()));
    expect(text).toContain('<pane xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight" state="frozen"/>');
    expect(text).toContain('rgb="FFFEF3C7"');
    expect(text).toContain('rgb="FFDCFCE7"');
  });

  it('xuất theo nhóm thì không có sheet Huy_Dong và tên file ghi nhóm', () => {
    const text = new TextDecoder().decode(generateCustomerPortfolioWorkbook(baseParams(), 'group1'));
    expect(text).not.toContain('name="Huy_Dong"');
    expect(loanPortfolioFileName('2026-07-28', 'all')).toBe('Danh_Muc_Dang_Vay_2026-07-28.xlsx');
    expect(loanPortfolioFileName('2026-07-28', 'group2to5')).toBe('Danh_Muc_Dang_Vay_Nhom_2-5_2026-07-28.xlsx');
  });
});

it('gom theo khách hàng, mỗi KUNN và tài sản dùng chung chỉ tính một lần', () => {
  const params = baseParams({
    contracts: [mockContracts[0], { ...mockContracts[0], Id: 103, ContractNumber: 'KUNN-03' }],
    creditContracts: [{ ...mockCreditContracts[0], CollateralIds: '101,102,103' }],
    collaterals: [mockCollaterals[0], ...[102, 103].map(Id => ({
      ...mockCollaterals[0], Id, AssetCode: 'TS-' + Id, AppraisalDate: '2026-02-10',
    }))],
  });
  const [secured, matrix] = buildLoanPortfolioTables(params);
  expect(secured.rows).toHaveLength(3);
  expect(secured.rows[0][0].rowSpan).toBe(3);
  expect(secured.rows.map(row => row[col(secured, 'Mã TSBĐ')].value)).toEqual(['TS-BDS-01', 'TS-102', 'TS-103']);
  expect(secured.rows[1][col(secured, 'Ngày định giá')].value).toBe('10/02/2026');
  expect(secured.totals[col(secured, 'Tổng mức cấp (VNĐ)')]).toBe(500_000_000);
  expect(secured.totals[col(secured, 'Dư nợ hiện hữu (VNĐ)')]).toBe(300_000_000);
  expect(matrix.rows).toHaveLength(6);
  for (const table of [secured, matrix]) expect(table.totals[col(table, 'Giá trị định giá (VNĐ)')]).toBe(2_400_000_000);
  expect(new TextDecoder().decode(generateCustomerPortfolioWorkbook(params))).toContain('A2:A4');
});

it('giữ ô khách hàng gộp khi đọc lại danh mục Excel và CSV, tách tài sản khỏi khoản vay', async () => {
  const { spreadsheetToText } = await import('../ai/spreadsheetText');
  const { read, utils } = await import('xlsx');
  const params = baseParams({
    contracts: Array.from({ length: 5 }, (_, i) => ({ ...mockContracts[0], Id: 101 + i, ContractNumber: 'GNN-' + i })),
    creditContracts: [{ ...mockCreditContracts[0], CollateralIds: null }],
    collaterals: Array.from({ length: 4 }, (_, i) => ({ ...mockCollaterals[0], Id: 101 + i, AssetCode: 'BD-' + i })),
  });
  const [table, detail] = buildLoanPortfolioTables(params);
  expect(detail.rows).toHaveLength(5);
  expect(detail.rows.every(row => row[col(detail, 'Mã TSBĐ')].value === '—')).toBe(true);
  expect(table.rows).toHaveLength(5);
  expect(table.rows[0][0].rowSpan).toBe(5);
  const bytes = buildLoanPortfolioWorkbook([table]);
  const sheet = read(bytes, { type: 'array' }).Sheets.Vay_Co_TSBD;
  const csv = new TextEncoder().encode(utils.sheet_to_csv(sheet));
  for (const [name, buffer] of [['test.xlsx', bytes], ['test.csv', csv]] as const) {
    const { text } = await spreadsheetToText(new Uint8Array(buffer).buffer, undefined, name);
    const lines = text.split('\n');
    expect(lines.filter(l => l.includes('CIF001') && l.includes('2026/HĐTD/001') && l.includes('GNN-'))).toHaveLength(5);
    expect(lines.filter(l => l.includes('CIF001') && l.includes('BD-'))).toHaveLength(4);
    expect(lines.some(l => l.includes('GNN-') && l.includes('BD-'))).toBe(false);
    expect(text).toContain('Hạn mức tín dụng');
    for (const header of ['Thời hạn GNN', 'Thời hạn HĐTD', 'Hiệu lực định giá', 'Số ngày còn lại']) expect(text).toContain(header);
  }
});

it('gộp đúng HĐTD khi các KUNN xen kẽ, tách lần tái tục và giữ nguyên số đầy đủ trong tệp', () => {
  const params = baseParams({
    contracts: [10, 11, 10].map((CreditContractId, i) => ({
      ...mockContracts[0], Id: 500 + i, CreditContractId, ContractNumber: 'HD/GNN-0' + (i + 1),
    })),
    creditContracts: [mockCreditContracts[0], { ...mockCreditContracts[0], Id: 11, HdtdNumber: 'HD-moi', RenewsCreditContractId: 10 }],
  });
  const [table] = buildLoanPortfolioTables(params);
  const hd = col(table, 'Số HĐTD gốc');
  expect(hd).toBe(5);
  expect(col(table, 'Số KUNN (GNN)')).toBe(hd + 1);
  expect(table.rows.map(r => r[hd].rowSpan)).toEqual([2, 0, 1]);
  expect(table.rows.map(r => r[hd+1].value)).toEqual(['HD/GNN-01', 'HD/GNN-03', 'HD/GNN-02']);
  expect(table.totals[col(table, 'Tổng mức cấp (VNĐ)')]).toBe(1_000_000_000);
  expect(new TextDecoder().decode(generateCustomerPortfolioWorkbook(params))).toContain('F2:F3');
});

it('ghép theo liên kết KUNN và CIF, tách tài khoản chưa liên kết, không lấy hạn mức từ tiền nhận nợ', () => {
  const row = { unitCode: '01', account: '12', customerCode: 'CIF001', customerName: 'An',
    rate: 0, balance: null, convertedBalance: 123, maturity: '2027-09-10', nextRateDate: null, nextDueDate: null };
  const kunn = { id: 101, customerId: 1, number: 'KUNN-01' };
  const params = { ...baseParams(), creditContracts: [{ ...mockCreditContracts[0], ContractAmount: null }],
    trackingRows: [{ ...row, kunn }, { ...row, account: '13', convertedBalance: 10 },
      { ...row, account: '14', customerCode: 'CIF999', kunn }] };
  const [table] = buildLoanPortfolioTables(params);
  const values = (header: string) => table.rows.map(r => r[col(table, header)].value);
  expect(values('Số tài khoản')).toEqual(['12', '13']);
  expect(values('Số HĐTD gốc')).toEqual(['2026/HĐTD/001', '']);
  expect(values('Số KUNN (GNN)')).toEqual(['KUNN-01', '']);
  expect(values('Tổng mức cấp (VNĐ)')).toEqual(['', '']);
  expect(values('Lãi suất (%/năm)')).toEqual(['0.00%', '0.00%']);
  expect(values('Ngày kết thúc GNN')).toEqual(['10/09/2027', '10/09/2027']);
  expect(table.totals[col(table, 'Dư nợ hiện hữu (VNĐ)')]).toBe(133);
  expect(buildLoanPortfolioTables(params, 'group1')[0].rows).toHaveLength(1);
  const [unlinked] = buildLoanPortfolioTables({ ...params, trackingRows: [row] });
  expect(unlinked.totals[col(unlinked, 'Dư nợ hiện hữu (VNĐ)')]).toBe(150_000_000);
});

it('Felix đọc tên phương thức vay rút gọn trong Excel và CSV', async () => {
  const { spreadsheetToText } = await import('../ai/spreadsheetText');
  const { read, utils } = await import('xlsx');
  const [table] = buildLoanPortfolioTables(baseParams({
    contracts: ['HMTD', 'Từng lần'].map((LoanMethod, i) => ({
      ...mockContracts[0], LoanMethod, Id: 101 + i, ContractNumber: 'GNN-' + i,
    })),
  }));
  const bytes = buildLoanPortfolioWorkbook([table]);
  const sheet = read(bytes, { type: 'array' }).Sheets.Vay_Co_TSBD;
  const csv = new TextEncoder().encode(utils.sheet_to_csv(sheet));
  for (const [name, buffer] of [['test.xlsx', bytes], ['test.csv', csv]] as const) {
    const { text } = await spreadsheetToText(new Uint8Array(buffer).buffer, undefined, name);
    expect(text).toContain('Hạn mức tín dụng');
    expect(text).toContain('Cho vay từng lần');
  }
});
