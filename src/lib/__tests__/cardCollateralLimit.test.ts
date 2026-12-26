import { describe, expect, it } from 'vitest';
import {
  checkCardCollateralLimit,
  isDepositCollateralAssetType,
} from '../cardCollateralLimit';
import type {
  CardContract,
  Collateral,
  LoanContract,
  PledgeLoan,
  PledgeLoanLink,
  SavingsBook,
} from '../../types';

const TODAY = '2026-08-06';

const makeCol = (over: Partial<Collateral>): Collateral => ({
  Id: 1,
  CustomerId: 1,
  AssetCode: 'TS-01',
  AssetType: 'Loại 1',
  AppraisedValue: 1_000_000_000,
  AppraisalDate: '2026-02-01',
  AppraisalTenorMonths: 12,
  ...over,
});

const makeLoan = (over: Partial<LoanContract>): LoanContract => ({
  Id: 100,
  CustomerId: 1,
  ContractNumber: 'HD01/GNN-01',
  ContractType: 0,
  LoanMethod: 'Cho vay từng lần',
  ContractAmount: 0,
  LoanAmount: 0,
  CurrentBalance: 0,
  IsSettled: false,
  ...over,
});

const makeCard = (over: Partial<CardContract>): CardContract => ({
  Id: 500,
  CustomerId: 1,
  CardContractNumber: 'NAT/2026/001',
  CardHolderSide: 'KH',
  CardProducts: 'Vietbank Visa Luxury',
  GrantedLimit: 0,
  ...over,
});

const makeBook = (over: Partial<SavingsBook>): SavingsBook => ({
  Id: 20,
  CustomerId: 1,
  BookNumber: 'STK-001',
  DepositType: 'tg_vnd',
  Currency: 'VND',
  ExchangeRate: null,
  Amount: 500_000_000,
  InterestRate: 5.5,
  OpenDate: '2026-01-01',
  Tenor: 12,
  TenorUnit: 'thang',
  MaturityDate: '2027-01-01',
  InterestPaymentMethod: 'end_term',
  PaidInterest: 0,
  IsClosed: false,
  ClosedDate: null,
  ClosingInterest: null,
  MovedFromCollateralId: null,
  Note: null,
  CreatedAt: '2026-01-01T00:00:00Z',
  ...over,
});

describe('isDepositCollateralAssetType', () => {
  it('nhận diện sổ tiết kiệm, tiền gửi, STK, CCTG và loại BĐS', () => {
    expect(isDepositCollateralAssetType('Sổ tiết kiệm')).toBe(true);
    expect(isDepositCollateralAssetType('STK khác')).toBe(true);
    expect(isDepositCollateralAssetType('Tiền gửi / STK')).toBe(true);
    expect(isDepositCollateralAssetType('Chứng chỉ tiền gửi')).toBe(true);
    expect(isDepositCollateralAssetType('Bất động sản đất ở')).toBe(false);
    expect(isDepositCollateralAssetType('Loại 1')).toBe(false);
    expect(isDepositCollateralAssetType(null)).toBe(false);
  });
});

describe('checkCardCollateralLimit — TH1 không TSBĐ', () => {
  it('không chặn LTV và luôn ép resolvedCollateralId về null kể cả khi còn id cũ', () => {
    const res = checkCardCollateralLimit({
      collateralKind: 'KHONG_TSBD',
      requestedLimit: 300_000_000,
      isDebit: false,
      collateralId: 7,
      collaterals: [makeCol({ Id: 7 })],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(res.ok).toBe(true);
    expect(res.resolvedCollateralId).toBeNull();
  });
});

describe('checkCardCollateralLimit — TH2 cụm TSBĐ', () => {
  it('chặn khi hạn mức vượt phần còn trống của cụm (khoản vay + thẻ khác)', () => {
    const nha = makeCol({ Id: 7, AssetType: 'Loại 1', AppraisedValue: 1_000_000_000 });
    const vay = makeLoan({ CollateralId: 7, CurrentBalance: 600_000_000 });
    const theKhac = makeCard({ Id: 501, CollateralId: 7, GrantedLimit: 100_000_000 });

    const vuot = checkCardCollateralLimit({
      collateralKind: 'CO_TSBD',
      requestedLimit: 150_000_000,
      isDebit: false,
      collateralId: 7,
      collaterals: [nha],
      loanContracts: [vay],
      otherCards: [theKhac],
      today: TODAY,
    });
    expect(vuot.ok).toBe(false);
    expect(vuot.check?.blocker).toBe('cluster_exceeded');
    expect(vuot.check?.maxAllowed).toBe(100_000_000);
    expect(vuot.message).toContain('cụm TSBĐ');

    const vuaDu = checkCardCollateralLimit({
      collateralKind: 'CO_TSBD',
      requestedLimit: 100_000_000,
      isDebit: false,
      collateralId: 7,
      collaterals: [nha],
      loanContracts: [vay],
      otherCards: [theKhac],
      today: TODAY,
    });
    expect(vuaDu.ok).toBe(true);
    expect(vuaDu.resolvedCollateralId).toBe(7);
  });

  it('bỏ qua khoản vay đã tất toán khi tính phần còn trống của cụm', () => {
    const nha = makeCol({ Id: 7, AssetType: 'Loại 1', AppraisedValue: 1_000_000_000 });
    const vayDaTatToan = makeLoan({ CollateralId: 7, CurrentBalance: 750_000_000, IsSettled: true });

    const res = checkCardCollateralLimit({
      collateralKind: 'CO_TSBD',
      requestedLimit: 500_000_000,
      isDebit: false,
      collateralId: 7,
      collaterals: [nha],
      loanContracts: [vayDaTatToan],
      otherCards: [],
      today: TODAY,
    });
    expect(res.ok).toBe(true);
  });

  it('chặn khi định giá TSBĐ đã hết hiệu lực', () => {
    const nha = makeCol({ Id: 7, AppraisalDate: '2024-01-01', AppraisalTenorMonths: 12 });
    const res = checkCardCollateralLimit({
      collateralKind: 'CO_TSBD',
      requestedLimit: 50_000_000,
      isDebit: false,
      collateralId: 7,
      collaterals: [nha],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(res.ok).toBe(false);
    expect(res.check?.blocker).toBe('appraisal_unusable');
  });
});

describe('checkCardCollateralLimit — TH3 tiền gửi / SavingsBooks (trần 90% & an toàn FK)', () => {
  it('áp trần 90% cho SavingsBook VND đang mở và trả CollateralId = null nếu không có MovedFromCollateralId', () => {
    const book = makeBook({ Id: 25, Amount: 500_000_000, MovedFromCollateralId: null });

    const vuot = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 460_000_000,
      isDebit: false,
      collateralId: null,
      savingsBookId: 25,
      collaterals: [],
      savingsBooks: [book],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(vuot.ok).toBe(false);
    expect(vuot.check?.blocker).toBe('product_cap_exceeded');
    expect(vuot.check?.maxAllowed).toBe(450_000_000);
    expect(vuot.resolvedCollateralId).toBeNull();

    const dungTran = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 450_000_000,
      isDebit: false,
      collateralId: null,
      savingsBookId: 25,
      collaterals: [],
      savingsBooks: [book],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(dungTran.ok).toBe(true);
    expect(dungTran.resolvedCollateralId).toBeNull();
  });

  it('giữ MovedFromCollateralId khi sổ tiết kiệm có nguồn từ Collaterals', () => {
    const book = makeBook({ Id: 25, Amount: 500_000_000, MovedFromCollateralId: 42 });
    const res = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 400_000_000,
      isDebit: false,
      collateralId: null,
      savingsBookId: 25,
      collaterals: [],
      savingsBooks: [book],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(res.ok).toBe(true);
    expect(res.resolvedCollateralId).toBe(42);
  });

  it('tính cả nghĩa vụ khoản vay cầm cố đang dùng chung sổ tiết kiệm', () => {
    const book = makeBook({ Id: 25, Amount: 500_000_000 });
    const pledgeLoan: PledgeLoan = {
      Id: 300,
      CustomerId: 1,
      ContractNumber: 'CC/2026/001',
      Amount: 300_000_000,
      InterestRate: 0,
      DisbursementDate: '2026-07-01',
      DueDate: '2026-10-01',
      LoanPurpose: null,
      IsClosed: false,
      ClosedDate: null,
      ClosedHow: null,
      LegacyCreditContractId: null,
      LegacyLoanContractId: null,
      Note: null,
      CreatedAt: '2026-07-01T00:00:00Z',
    };
    const link: PledgeLoanLink = {
      Id: 1,
      PledgeLoanId: 300,
      SavingsBookId: 25,
      PrincipalCovered: 300_000_000,
      ReleasedDate: null,
    };

    const vuot = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 250_000_000,
      isDebit: false,
      collateralId: null,
      savingsBookId: 25,
      collaterals: [],
      savingsBooks: [book],
      loanContracts: [],
      otherCards: [],
      pledgeLoans: [pledgeLoan],
      pledgeLinks: [link],
      pledgeRepayments: [],
      today: TODAY,
    });
    expect(vuot.ok).toBe(false);
    expect(vuot.check?.blocker).toBe('cluster_exceeded');
    expect(vuot.check?.maxAllowed).toBe(200_000_000);
  });

  it('chặn sổ tiết kiệm đã tất toán hoặc sổ ngoại tệ thiếu tỷ giá', () => {
    const daDong = makeBook({ Id: 26, IsClosed: true });
    expect(
      checkCardCollateralLimit({
        collateralKind: 'TIEN_GUI',
        requestedLimit: 50_000_000,
        isDebit: false,
        collateralId: null,
        savingsBookId: 26,
        collaterals: [],
        savingsBooks: [daDong],
        loanContracts: [],
        otherCards: [],
        today: TODAY,
      }).ok
    ).toBe(false);

    const ngoaiTeThieuTyGia = makeBook({
      Id: 27,
      DepositType: 'tg_foreign',
      Currency: 'USD',
      Amount: 10_000,
      ExchangeRate: null,
    });
    expect(
      checkCardCollateralLimit({
        collateralKind: 'TIEN_GUI',
        requestedLimit: 50_000_000,
        isDebit: false,
        collateralId: null,
        savingsBookId: 27,
        collaterals: [],
        savingsBooks: [ngoaiTeThieuTyGia],
        loanContracts: [],
        otherCards: [],
        today: TODAY,
      }).ok
    ).toBe(false);
  });

  it('áp trần 90% cho Collateral có AssetType "Tiền gửi / STK" và chặn khi chưa chọn tiền gửi', () => {
    const colDeposit = makeCol({
      Id: 9,
      AssetType: 'Tiền gửi / STK',
      AppraisedValue: 500_000_000,
      LtvPercent: 100,
    });

    const vuot = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 460_000_000,
      isDebit: false,
      collateralId: 9,
      collaterals: [colDeposit],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(vuot.ok).toBe(false);
    expect(vuot.check?.blocker).toBe('product_cap_exceeded');
    expect(vuot.resolvedCollateralId).toBe(9);

    const chuaChon = checkCardCollateralLimit({
      collateralKind: 'TIEN_GUI',
      requestedLimit: 50_000_000,
      isDebit: false,
      collateralId: null,
      savingsBookId: null,
      collaterals: [colDeposit],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(chuaChon.ok).toBe(false);
  });
});

describe('thẻ ghi nợ và hợp đồng đã đóng', () => {
  it('không chặn LTV khi đánh dấu đóng hợp đồng thẻ CO_TSBD dù định giá hết hạn', () => {
    const nhaHetHan = makeCol({ Id: 7, AppraisalDate: '2024-01-01', AppraisalTenorMonths: 12 });
    const res = checkCardCollateralLimit({
      collateralKind: 'CO_TSBD',
      requestedLimit: 200_000_000,
      isDebit: false,
      isClosed: true,
      collateralId: 7,
      collaterals: [nhaHetHan],
      loanContracts: [],
      otherCards: [],
      today: TODAY,
    });
    expect(res.ok).toBe(true);
    expect(res.resolvedCollateralId).toBe(7);
  });
});
