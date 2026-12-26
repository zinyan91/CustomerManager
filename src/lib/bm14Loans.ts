import { formatMoneyInput } from './utils';

export interface Bm14Loan {
  contractNo?: string;
  gnnNo?: string;
  loanAccNo?: string;
  principalAmount?: string;
  interestAmount?: string;
}

export function bm14Loans(data: Bm14Loan & { loans?: Bm14Loan[] } = {}): Bm14Loan[] {
  if (data.loans?.length) return data.loans;
  const { contractNo, gnnNo, loanAccNo, principalAmount, interestAmount } = data;
  return [{ contractNo, gnnNo, loanAccNo, principalAmount, interestAmount }];
}

export function loanTotal(rows: Bm14Loan[], key: 'principalAmount' | 'interestAmount') {
  const amounts = rows.map(row => row[key]?.replace(/\D/g, '')).filter(Boolean);
  return amounts.length ? formatMoneyInput(String(amounts.reduce((sum, n) => sum + BigInt(n!), 0n))) : '';
}
