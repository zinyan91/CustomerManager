import type { DisbursementReport } from '../../types/disbursementReport';
import type { LoanTrackingImport } from '../../types/loanTracking';
import { tryParseDisbursementWorkbook } from '../disbursementReport/parseWorkbook';
import { tryParseLoanTrackingWorkbook } from '../loanTracking/parseWorkbook';
import { read, utils } from 'xlsx';
import { getKqkdKind } from '../businessResult/importFiles';
import { normalizeHeader } from '../debtReport/parseWorkbook';
import { readReportWorkbook } from './readReportWorkbook';
import { readReconciliation } from '../kpiReconciliation';

function hasKpiLayout(buffer: ArrayBuffer) {
  const sheet = read(buffer, { sheets: ['DSNS'], sheetRows: 6 }).Sheets.DSNS;
  return sheet && sheet.I6?.v === 'Tên TTKD' && sheet.J6?.v === 'Mã NV' && sheet.L6?.v === 'Họ và tên';
}

export async function splitChatReportFiles(files: readonly File[]) {
  const disbursements = new Map<string, DisbursementReport>();
  const kqkd: File[] = [];
  const unclassified: File[] = [];
  const kpi: Awaited<ReturnType<typeof readReconciliation>>[] = [];
  const loanTracking: LoanTrackingImport = { filenames: [], rows: [] };
  const accounts = new Set<string>();
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: file vượt 10 MB.`);
    const buffer = await file.arrayBuffer();
    if (/\.xls[mx]$/i.test(file.name) && hasKpiLayout(buffer)) {
      const item = await readReconciliation(file, buffer);
      if (kpi.some(entry => entry.month === item.month)) throw new Error('Trùng kỳ KPI ' + item.month);
      kpi.push(item);
      continue;
    }
    const csv = /\.csv$/i.test(file.name);
    let hasLoans = false;
    if (csv || /\.xls[mx]?$/i.test(file.name)) {
      let rows;
      try {
        rows = tryParseLoanTrackingWorkbook(buffer, false, csv);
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
        hasLoans = true;
      }
    }
    const report = tryParseDisbursementWorkbook(buffer, file.name);
    const detectedKinds = () => {
      const book = readReportWorkbook(new Uint8Array(buffer), file.name);
      return book.SheetNames.flatMap(name => utils.sheet_to_json<unknown[]>(book.Sheets[name], {
        header: 1, range: 'A1:CH15', raw: true,
      }).map(row => getKqkdKind(row.map(normalizeHeader)))).filter(Boolean);
    };
    const kinds = detectedKinds();
    if (hasLoans || kinds.includes('debt') || (!report && kinds.length)) kqkd.push(file);
    else if (!report) unclassified.push(file);
    if (!report) {
      continue;
    }
    const duplicate = disbursements.get(report.period);
    if (duplicate) throw new Error(`Hai tệp Thu nợ – Giải ngân cùng kỳ: ${duplicate.fileName} và ${file.name}.`);
    disbursements.set(report.period, report);
  }
  return { unclassified, kpi, disbursements: [...disbursements.values()], kqkd, loanTracking: loanTracking.rows.length ? loanTracking : null };
}
