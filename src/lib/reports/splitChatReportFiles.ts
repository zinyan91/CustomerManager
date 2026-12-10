import type { DisbursementReport } from '../../types/disbursementReport';
import type { LoanTrackingImport } from '../../types/loanTracking';
import { tryParseDisbursementWorkbook } from '../disbursementReport/parseWorkbook';
import { tryParseLoanTrackingWorkbook } from '../loanTracking/parseWorkbook';

export async function splitChatReportFiles(files: readonly File[]) {
  const disbursements = new Map<string, DisbursementReport>();
  const kqkd: File[] = [];
  const loanTracking: LoanTrackingImport = { filenames: [], rows: [] };
  const accounts = new Set<string>();
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: file vượt 10 MB.`);
    const buffer = await file.arrayBuffer();
    if (/\.xlsx?$/i.test(file.name)) {
      let rows;
      try {
        rows = tryParseLoanTrackingWorkbook(buffer);
      } catch (cause) {
        throw new Error(`${file.name}: ${cause instanceof Error ? cause.message : String(cause)}`);
      }
      if (rows) {
        for (const row of rows) {
          const key = JSON.stringify([row.unitCode, row.account]);
          if (accounts.has(key)) throw new Error(`${file.name}: Số tài khoản ${row.account} bị trùng giữa các tệp khoản vay.`);
          accounts.add(key);
          loanTracking.rows.push(row);
        }
        if (loanTracking.rows.length > 10_000) throw new Error('Báo cáo khoản vay vượt quá 10.000 dòng dữ liệu.');
        loanTracking.filenames.push(file.name);
        continue;
      }
    }
    const report = tryParseDisbursementWorkbook(buffer, file.name);
    if (!report) {
      kqkd.push(file);
      continue;
    }
    const duplicate = disbursements.get(report.period);
    if (duplicate) throw new Error(`Hai tệp Thu nợ – Giải ngân cùng kỳ: ${duplicate.fileName} và ${file.name}.`);
    disbursements.set(report.period, report);
  }
  return { disbursements: [...disbursements.values()], kqkd, loanTracking: loanTracking.rows.length ? loanTracking : null };
}
