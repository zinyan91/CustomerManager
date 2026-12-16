import { readImportDate } from '../businessResult/importFiles';
import type { DisbursementReport } from '../../types/disbursementReport';
import { lastDayOfMonthIso } from '../debtReport/parseWorkbook';

export function disbursementDay(fileName: string, monthEnd: string | null): string | null {
  const encoded = /(?:^|_)LN003\s*_\d+_(20\d{6})(?=_|\.)/i.exec(fileName)?.[1];
  if (encoded) return readImportDate(encoded);
  const date = /(?:^|[\s_-])(\d{1,2})\.(\d{1,2})(?:\.(20\d{2}))?\.(?:csv|xlsx?)$/i.exec(fileName);
  if (!date) return monthEnd;
  const month = date[2].padStart(2, '0');
  const year = date[3] ?? monthEnd?.slice(0, 4);
  if (!year) return null;
  const day = readImportDate(year + month + date[1].padStart(2, '0'));
  if (!day || (monthEnd && monthEnd.slice(0, 7) !== day.slice(0, 7))) {
    throw new Error(`${fileName}: ngày chốt không hợp lệ hoặc khác tháng giải ngân.`);
  }
  return day;
}

export function dashboardPeriods(reports: readonly DisbursementReport[]): DisbursementReport[] {
  const byDay = new Map<string, DisbursementReport>();
  for (const report of reports) {
    const [year, month] = report.period.split('-').map(Number);
    const short = /(?:^|[\s_-])(\d{1,2})\.(\d{1,2})\.(?:csv|xlsx?)$/i.exec(report.fileName);
    const day = short && Number(short[2]) === month && report.period === lastDayOfMonthIso(year, month)
      ? readImportDate(report.period.slice(0, 8) + short[1].padStart(2, '0')) : null;
    if (!day || day === report.period) byDay.set(report.period, report);
    else if (!byDay.has(day)) byDay.set(day, { ...report, period: day });
  }
  return [...byDay.values()].sort((a, b) => a.period.localeCompare(b.period));
}
