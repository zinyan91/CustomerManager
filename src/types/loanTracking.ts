export interface LoanTrackingRow {
  unitCode: string;
  customerCode: string;
  customerName: string;
  account: string;
  rate: number | null;
  balance: number | null;
  convertedBalance: number | null;
  maturity: string | null;
  nextRateDate: string | null;
  nextDueDate: string | null;
  sourceOfficerCode?: string;
  paidDate?: string | null;
  overdueInterest?: number | null;
  nextPrincipal?: number | null;
  nextInterest?: number | null;
  cutoff?: string;
  kunn?: { id: number; customerId: number; number: string };
}

export interface LoanTrackingPeriod {
  period: string;
  rowCount: number;
  uploadedAt: string;
}

export interface LoanTrackingImport {
  filenames: string[];
  rows: LoanTrackingRow[];
}
