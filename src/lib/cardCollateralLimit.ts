import type {
  CardContract,
  Collateral,
  LoanContract,
  PledgeLoan,
  PledgeLoanLink,
  PledgeLoanRepayment,
  SavingsBook,
} from '../types';
import type { CardCollateralKind } from './cardContract';
import { CARD_STK_LTV_PERCENT, isSavingsPassbook } from './collateralMath';
import { checkCardLimit, type CardLimitCheck } from './creditLimit';
import { allocateObligations, FOREIGN_DEPOSIT_LTV_PERCENT, savingsPrincipalVnd } from './savingsBook';
import { fmtMoney, todayIso } from './utils';

export function isDepositCollateralAssetType(assetType?: string | null): boolean {
  if (!assetType) return false;
  if (isSavingsPassbook(assetType)) return true;
  const lower = assetType.toLowerCase();
  return /tiết kiệm|tiet kiem|tiền gửi|tien gui|\bstk\b|chứng chỉ tiền gửi|cctg/.test(lower);
}

export interface CardCollateralLimitInput {
  collateralKind: CardCollateralKind;
  requestedLimit: number;
  isDebit: boolean;
  isClosed?: boolean;
  collateralId: number | null;
  savingsBookId?: number | null;
  collaterals: Collateral[];
  savingsBooks?: SavingsBook[];
  loanContracts: LoanContract[];
  otherCards: CardContract[];
  pledgeLoans?: PledgeLoan[];
  pledgeLinks?: PledgeLoanLink[];
  pledgeRepayments?: PledgeLoanRepayment[];
  getOutstanding?: (c: LoanContract) => number;
  today?: string;
}

export interface CardCollateralLimitResult {
  ok: boolean;
  message?: string;
  check?: CardLimitCheck;
  resolvedCollateralId: number | null;
}

function formatCardLimitMessage(check: CardLimitCheck): string {
  if (check.blocker === 'appraisal_unusable') {
    return 'Tài sản bảo đảm chưa có định giá hoặc định giá đã hết hiệu lực, không thể cấp hạn mức thẻ.';
  }
  if (check.blocker === 'product_cap_exceeded') {
    return `Hạn mức thẻ vượt trần ${CARD_STK_LTV_PERCENT}% giá trị tiền gửi (tối đa ${fmtMoney(check.maxAllowed)}, đang khai ${fmtMoney(check.requested)}).`;
  }
  return `Hạn mức thẻ vượt phần còn trống của cụm TSBĐ (khả năng bảo đảm ${fmtMoney(check.clusterCapacity)}, đã dùng ${fmtMoney(check.clusterUsed)}, còn tối đa ${fmtMoney(check.maxAllowed)}, đang khai ${fmtMoney(check.requested)}).`;
}

function resolveCollateralId(
  collateralKind: CardCollateralKind,
  collateralId: number | null,
  savingsBookId: number | null | undefined,
  savingsBooks: SavingsBook[] | undefined
): number | null {
  if (collateralKind === 'KHONG_TSBD') return null;
  if (collateralKind === 'TIEN_GUI' && savingsBookId != null) {
    // CardContracts.CollateralId là FK trỏ Collaterals; chỉ lưu MovedFromCollateralId khi có, không ghi SavingsBooks.Id.
    const book = (savingsBooks ?? []).find(b => b.Id === savingsBookId);
    return book?.MovedFromCollateralId ?? null;
  }
  return collateralId ?? null;
}

function checkSavingsBookLimit(
  book: SavingsBook,
  input: CardCollateralLimitInput,
  todayStr: string
): CardCollateralLimitResult {
  if (book.IsClosed) {
    return {
      ok: false,
      message: `Sổ tiết kiệm ${book.BookNumber} đã tất toán, không thể dùng bảo đảm cho thẻ.`,
      resolvedCollateralId: null,
    };
  }
  if (book.DepositType === 'tg_foreign' && (!book.ExchangeRate || book.ExchangeRate <= 0)) {
    return {
      ok: false,
      message: `Sổ ngoại tệ ${book.BookNumber} chưa có tỷ giá quy đổi VNĐ.`,
      resolvedCollateralId: null,
    };
  }

  const principalVnd = savingsPrincipalVnd(book);
  if (principalVnd <= 0) {
    return {
      ok: false,
      message: `Sổ tiết kiệm ${book.BookNumber} chưa có số dư hợp lệ.`,
      resolvedCollateralId: null,
    };
  }

  const resolvedCollateralId = book.MovedFromCollateralId ?? null;
  const syntheticId = resolvedCollateralId ?? -book.Id;
  const syntheticCollateral: Collateral = {
    Id: syntheticId,
    CustomerId: book.CustomerId,
    AssetCode: book.BookNumber,
    AssetType: 'Sổ tiết kiệm',
    AppraisedValue: principalVnd,
    Value: principalVnd,
    LtvPercent: book.DepositType === 'tg_foreign' ? FOREIGN_DEPOSIT_LTV_PERCENT : 100,
    AppraisalDate: todayStr,
    AppraisalTenorMonths: 12,
  };

  const allocations = allocateObligations(
    input.pledgeLoans ?? [],
    input.pledgeLinks ?? [],
    input.pledgeRepayments ?? []
  );
  const pledgeSyntheticLoans: LoanContract[] = (allocations.get(book.Id) ?? []).map((alloc, index) => ({
    Id: -(1_000_000 + alloc.pledgeLoanId * 100 + index),
    CustomerId: book.CustomerId,
    CollateralId: syntheticId,
    ContractNumber: alloc.contractNumber,
    ContractType: 0,
    LoanMethod: 'Cho vay từng lần',
    CurrentBalance: alloc.obligation,
    LoanAmount: alloc.obligation,
  }));

  const activeLoans = input.loanContracts.filter(l => !l.IsSettled);
  const allCollaterals = [
    ...input.collaterals.filter(c => c.Id !== syntheticId),
    syntheticCollateral,
  ];
  const outstandingFn = input.getOutstanding
    ? (c: LoanContract) => (c.Id < 0 ? (c.CurrentBalance ?? 0) : input.getOutstanding!(c))
    : undefined;

  const check = checkCardLimit(
    input.requestedLimit,
    syntheticCollateral,
    [...activeLoans, ...pledgeSyntheticLoans],
    input.otherCards,
    allCollaterals,
    outstandingFn,
    todayStr
  );

  return {
    ok: !check.exceeded,
    message: check.exceeded ? formatCardLimitMessage(check) : undefined,
    check,
    resolvedCollateralId,
  };
}

export function checkCardCollateralLimit(
  input: CardCollateralLimitInput
): CardCollateralLimitResult {
  const resolvedCollateralId = resolveCollateralId(
    input.collateralKind,
    input.collateralId,
    input.savingsBookId,
    input.savingsBooks
  );

  if (input.isDebit || input.isClosed || input.collateralKind === 'KHONG_TSBD') {
    return { ok: true, resolvedCollateralId };
  }

  const todayStr = input.today || todayIso();

  if (input.collateralKind === 'TIEN_GUI') {
    if (input.savingsBookId != null) {
      const book = (input.savingsBooks ?? []).find(b => b.Id === input.savingsBookId) ?? null;
      if (!book) {
        return {
          ok: false,
          message: 'Không tìm thấy sổ tiết kiệm đã chọn.',
          resolvedCollateralId: null,
        };
      }
      return checkSavingsBookLimit(book, input, todayStr);
    }

    if (input.collateralId != null) {
      const found = input.collaterals.find(c => c.Id === input.collateralId) ?? null;
      if (!found) {
        const migrated = (input.savingsBooks ?? []).find(
          b => b.MovedFromCollateralId === input.collateralId
        );
        if (migrated) return checkSavingsBookLimit(migrated, input, todayStr);
        return {
          ok: false,
          message: 'Không tìm thấy tài sản tiền gửi đã chọn.',
          resolvedCollateralId: null,
        };
      }

      const depositCol: Collateral = isSavingsPassbook(found.AssetType)
        ? found
        : { ...found, AssetType: 'Sổ tiết kiệm', LtvPercent: found.LtvPercent ?? 100 };
      const allCollaterals = input.collaterals.map(c => (c.Id === depositCol.Id ? depositCol : c));
      const activeLoans = input.loanContracts.filter(l => !l.IsSettled);
      const check = checkCardLimit(
        input.requestedLimit,
        depositCol,
        activeLoans,
        input.otherCards,
        allCollaterals,
        input.getOutstanding,
        todayStr
      );
      return {
        ok: !check.exceeded,
        message: check.exceeded ? formatCardLimitMessage(check) : undefined,
        check,
        resolvedCollateralId: found.Id,
      };
    }

    return {
      ok: false,
      message: 'Chọn sổ tiết kiệm hoặc tài sản tiền gửi bảo đảm cho thẻ.',
      resolvedCollateralId: null,
    };
  }

  const collateral = input.collaterals.find(c => c.Id === input.collateralId) ?? null;
  if (!collateral) {
    return {
      ok: false,
      message: 'Không tìm thấy tài sản bảo đảm đã chọn.',
      resolvedCollateralId: input.collateralId,
    };
  }

  const activeLoans = input.loanContracts.filter(l => !l.IsSettled);
  const check = checkCardLimit(
    input.requestedLimit,
    collateral,
    activeLoans,
    input.otherCards,
    input.collaterals,
    input.getOutstanding,
    todayStr
  );

  return {
    ok: !check.exceeded,
    message: check.exceeded ? formatCardLimitMessage(check) : undefined,
    check,
    resolvedCollateralId: collateral.Id,
  };
}
