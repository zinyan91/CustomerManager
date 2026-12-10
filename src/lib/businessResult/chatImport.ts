import { todayIso } from '../utils';
import { parseKqkdImport, readImportDate } from './importFiles';
import { applyKqkdImport, previewKqkdImport } from './importPeriods';
import type { KqkdRecord } from '../../types/businessResult';

export async function prepareKqkdChatImport(files: readonly File[], record: KqkdRecord, includeDepositClassification: boolean) {
  const reports = [];
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: file vượt 10 MB.`);
    const report = parseKqkdImport(new Uint8Array(await file.arrayBuffer()), file.name);
    const dates = new Set([...file.name.matchAll(/(?<!\d)20\d{6}(?!\d)/g)]
      .flatMap(([match]) => readImportDate(match) ?? []));
    const day = report.kind === 'deposit' ? report.day : dates.size === 1 ? [...dates][0] : undefined;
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
  const periods = [];
  for (const day of days) {
    const group = groups.get(day)!;
    const inputs = group.map(({ report }) => report);
    const preview = previewKqkdImport(sheet, day, inputs);
    sheet = applyKqkdImport(sheet, day, preview.values);
    const deposit = inputs.find((report) => report.kind === 'deposit');
    if (deposit?.customerCifs && includeDepositClassification) depositReports.push({ day, cifs: deposit.customerCifs });
    periods.push({ day, preview, filenames: group.map(({ name }) => name) });
  }
  return { periods, sheet, depositReports, version: record.version };
}
