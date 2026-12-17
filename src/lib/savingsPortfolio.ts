import type { DepositKind } from './depositMovement';
import type { SavingsBook } from '../types';
import type { DepositReportAccount } from './api/depositReportAccountsApi';
import { savingsMaturityDate, savingsPrincipalVnd } from './savingsBook';

export interface SavingsPortfolioRow {
  id: string;
  number: string;
  coreNumber?: string;
  customerId: number | null;
  reportCif?: string | null;
  reportName?: string | null;
  balanceVnd: number | null;
  rate: number | null;
  openDate: string | null;
  maturityDate: string | null;
  manualBook?: SavingsBook;
  depositKind?: DepositKind;
}

function accountKey(customerId: number, number: string) {
  const value = number.trim().toUpperCase().replace(/^0+(?=\d+$)/, '');
  return `${customerId}:${value}`;
}

export function combineSavingsPortfolio(books: SavingsBook[], accounts: DepositReportAccount[]): SavingsPortfolioRow[] {
  const byNumber = new Map<string, SavingsBook[]>();
  for (const book of books) {
    if (book.IsClosed) continue;
    const key = accountKey(book.CustomerId, book.BookNumber);
    byNumber.set(key, [...(byNumber.get(key) ?? []), book]);
  }
  const matches = accounts.map(account => {
    const id = account.CustomerId;
    if (id === null) return undefined;
    const keys = [account.Account, account.CoreAccount].map(number => accountKey(id, number));
    const candidates = new Set(keys.flatMap(key => byNumber.get(key) ?? []));
    return candidates.size === 1 ? [...candidates][0] : undefined;
  });
  const usages = new Map<number, number>();
  for (const book of matches) {
    if (book) usages.set(book.Id, (usages.get(book.Id) ?? 0) + 1);
  }
  const joined = new Set<number>();
  const rows = accounts.map((account, index): SavingsPortfolioRow => {
    const match = matches[index];
    const book = match && usages.get(match.Id) === 1 ? match : undefined;
    if (book) joined.add(book.Id);
    return {
      id: `report-${account.Account}`, number: account.Account, coreNumber: account.CoreAccount,
      reportCif: account.ReportCif, reportName: account.ReportName,
      customerId: account.CustomerId, balanceVnd: account.BalanceVnd, rate: account.InterestPercent ?? book?.InterestRate ?? null,
      openDate: account.OpenDate ?? book?.OpenDate ?? null,
      maturityDate: account.MaturityDate ?? (book ? savingsMaturityDate(book) : null), manualBook: book,
    };
  });
  for (const book of books) {
    if (!joined.has(book.Id)) rows.push({
      id: `book-${book.Id}`, number: book.BookNumber, customerId: book.CustomerId,
      balanceVnd: book.Currency !== 'VND' && !(book.ExchangeRate && book.ExchangeRate > 0)
        ? null : savingsPrincipalVnd(book),
      rate: book.InterestRate, openDate: book.OpenDate,
      maturityDate: savingsMaturityDate(book), manualBook: book,
    });
  }
  return rows;
}
