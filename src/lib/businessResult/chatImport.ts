import * as XLSX from 'xlsx';
import { readReportWorkbook } from '../reports/readReportWorkbook';
import { parseIncome } from './incomeExpense';
import { todayIso } from '../utils';
import { parseKqkdImport, readImportDate } from './importFiles';
import { applyKqkdImport, previewKqkdImport } from './importPeriods';
import type { KqkdRecord, IncomeReport } from '../../types/businessResult';
import type { DisbursementReport } from '../../types/disbursementReport';
import { disbursementTotals } from '../disbursementReport/summary';

export async function prepareKqkdChatImport(files: readonly File[], record: KqkdRecord, includeDepositClassification: boolean,
  transactions: readonly DisbursementReport[] = []) {
  const reports = [];
  const incomes: IncomeReport[] = [];
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: file vượt 10 MB.`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const book = readReportWorkbook(bytes, file.name);
    const dates = new Set([...file.name.matchAll(/(?<!\d)20\d{6}(?!\d)/g)]
      .flatMap(([match]) => readImportDate(match) ?? []));
    const matches = book.SheetNames.filter(n => String(book.Sheets[n].A2?.v).trim().toUpperCase() === 'BÁO CÁO NHANH THU NHẬP CHI PHÍ');
    if (matches.length) {
      const day = [...dates][0];
      if (matches.length !== 1 || dates.size !== 1 || day > todayIso()) throw new Error(file.name + ': cần một bảng thu chi và một ngày chốt YYYYMMDD hợp lệ trong tên tệp.');
      const ws = book.Sheets[matches[0]];
      if (Object.values(ws).some(cell => cell.t === 'e')) throw new Error(file.name + ': bảng có ô lỗi Excel.');
      const income = parseIncome(XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: true }))!;
      const same = (r: IncomeReport) => r.day === day && r.code === income.code;
      if (incomes.some(same)) throw new Error('Trùng báo cáo thu chi cùng đơn vị và ngày chốt.');
      incomes.push({ ...income, day });
      continue;
    }
    const report = parseKqkdImport(bytes, file.name, book);
    const short = /(?:^|[\s_-])(\d{1,2})\.(\d{1,2})\.(?:csv|xlsx?)$/i.exec(file.name);
    const matching = short && !dates.size ? transactions.filter(r =>
      r.period.endsWith(`-${short[2].padStart(2, '0')}-${short[1].padStart(2, '0')}`)) : [];
    if (report.kind === 'debt' && report.day && dates.size && !dates.has(report.day)) {
      throw new Error(file.name + ': ngày chốt trong bảng khác ngày trên tên tệp.');
    }
    const day = (report.kind === 'deposit' || report.kind === 'debt') && report.day ? report.day : dates.size === 1 ? [...dates][0]
      : matching.length === 1 ? matching[0].period : undefined;
    reports.push({ name: file.name, report, day, ambiguous: report.kind !== 'deposit' && dates.size > 1 });
  }
  const days = [...new Set(reports.flatMap(({ day }) => day ? [day] : []))].sort();
  const groups = new Map<string, typeof reports>();
  const today = todayIso();
  for (const item of reports) {
    const { name, report, ambiguous } = item;
    const day = item.day ?? (!ambiguous && days.length === 1 ? days[0] : undefined);
    if (!day) throw new Error(`Không xác định được ngày chốt cho ${name}. Dùng tên tệp có một ngày YYYYMMDD hoặc gửi cùng tệp Huy động của kỳ đó.`);
    if (day > today) throw new Error(`${name}: ngày chốt số liệu không được sau hôm nay.`);
    const group = groups.get(day) ?? [];
    const duplicate = group.find((previous) => previous.report.kind === report.kind);
    if (duplicate) throw new Error(`Trùng loại báo cáo ngày ${day}: “${duplicate.name}” và “${name}”. Chọn bản dùng cho kỳ này.`);
    group.push(item);
    groups.set(day, group);
  }

  let sheet = record.sheet;
  const depositReports = [];
  const debtReports = [];
  const disbursements: DisbursementReport[] = [];
  const periods = [];
  for (const day of days) {
    const group = groups.get(day)!;
    const inputs = group.map(({ report }) => report);
    const preview = previewKqkdImport(sheet, day, inputs);
    sheet = applyKqkdImport(sheet, day, preview.values);
    const debt = inputs.find(report => report.kind === 'debt');
    if (debt) debtReports.push({ day, rows: debt.rows });
    const deposit = inputs.find((report) => report.kind === 'deposit');
    if (deposit?.customerCifs && includeDepositClassification) depositReports.push({ day, cifs: deposit.customerCifs, accounts: deposit.accounts });
    const filenames = group.map(({ name }) => name);
    const report = transactions.find(item => item.period === day);
    if (report) {
      const totals = disbursementTotals(report.rows);
      const expected = totals.openingBalance + totals.disbursed - totals.collected;
      if (Math.round(expected) !== Math.round(totals.closingBalance)) {
        throw new Error(`${report.fileName}: dư nợ đầu kỳ cộng giải ngân trừ thu nợ không khớp dư nợ cuối kỳ.`);
      }
      if (debt && Math.round(debt.total) !== Math.round(totals.closingBalance)) {
        throw new Error(`${report.fileName}: dư nợ cuối kỳ không khớp tệp dư nợ ngày ${day}.`);
      }
      disbursements.push(report);
      if (!filenames.includes(report.fileName)) filenames.push(report.fileName);
    }
    periods.push({ day, preview, filenames });
  }
  const previous = sheet.incomeReports ?? [];
  if (files.length === 1 && transactions.some(t => t.fileName === files[0].name && !disbursements.includes(t))) {
    throw new Error('Ngày chốt KQKD không khớp kỳ thu nợ và giải ngân trong cùng tệp.');
  }
  const replaced = previous.filter(r => incomes.some(i => i.day === r.day && i.code === r.code));
  if (incomes.length) sheet = { ...sheet, incomeReports: [...incomes, ...previous.filter(r => !replaced.includes(r))].sort((a,b) => b.day.localeCompare(a.day)) };
  const deposits = reports.flatMap(({ report }) => report.kind === 'deposit' ? [report] : []);
  return { deposits, incomes, replaced, periods, sheet, depositReports, debtReports, disbursements, version: record.version };
}
