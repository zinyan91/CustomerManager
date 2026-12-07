import type { KqkdSheet } from '../../types/businessResult';
import { importDateLabel, readImportDate, type KqkdImportFile } from './importFiles';
import { addValueColumn, periodColumns, setCell } from './sheet';

export type CardImportMode = 'new' | 'snapshot';
export const IMPORT_METRICS = {
  duNo: 'Dư nợ',
  huyDong: 'Huy động FIXDEP/FIXDEPJ',
  casaCuoiNgay: 'CASA cuối ngày',
  soKh: 'Số lượng KH',
  the: 'Thẻ tín dụng',
};
type Metric = keyof typeof IMPORT_METRICS;
type Values = Partial<Record<Metric, number>>;

const million = (amount: number) => Math.round(amount) / 1_000_000;
const datablePeriods = (sheet: KqkdSheet) =>
  periodColumns(sheet).flatMap(c => {
    const date = readImportDate(c.label);
    return date ? [{ id: c.id, date }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));

export function previewKqkdImport(sheet: KqkdSheet, day: string, files: KqkdImportFile[], cardMode: CardImportMode | null) {
  if (readImportDate(day) !== day) throw new Error('Chọn ngày chốt số liệu hợp lệ.');
  if (new Set(files.map(file => file.kind)).size !== files.length) throw new Error('Chỉ chọn một file cho mỗi loại báo cáo.');
  const periods = datablePeriods(sheet);
  const values: Values = {};
  const base: Partial<Record<Metric, { day: string; old: number; newCount: number }>> = {};
  let unknownCardPlans: string[] = [];
  const accumulate = (metric: 'soKh' | 'the', events: { id: string; day: string }[]) => {
    if (periods.some(period => period.date > day)) throw new Error('Chọn mốc mới nhất hoặc thêm mốc mới để nhập số phát sinh.');
    const row = sheet.rows.find(row => row.id === metric);
    const last = periods.filter(period => period.date < day && typeof row?.values[period.id] === 'number').at(-1);
    const old = last ? row?.values[last.id] : null;
    if (!last || old == null) throw new Error(`Thiếu số kỳ trước cho chỉ tiêu ${IMPORT_METRICS[metric]}.`);
    const newCount = new Set(events.filter(event => event.day > last.date && event.day <= day).map(event => event.id)).size;
    base[metric] = { day: last.date, old, newCount };
    values[metric] = old + newCount;
  };

  for (const file of files) {
    switch (file.kind) {
      case 'debt':
        values.duNo = million(file.total);
        break;
      case 'deposit':
        if (file.day !== day) throw new Error(`Ngày báo cáo huy động là ${importDateLabel(file.day)}.`);
        values.huyDong = million(file.term);
        values.casaCuoiNgay = million(file.casa);
        break;
      case 'customers':
        accumulate('soKh', file.events);
        break;
      case 'cards':
        unknownCardPlans = file.unknownPlans;
        if (cardMode === 'new') accumulate('the', file.events);
        if (cardMode === 'snapshot') values.the = new Set(file.events.filter(event => event.day <= day).map(event => event.id)).size;
        break;
    }
  }

  for (const metric of Object.keys(values) as Metric[]) {
    if (metric !== 'casaCuoiNgay' && !sheet.rows.some(row => row.id === metric)) {
      throw new Error(`Bảng thiếu dòng ${IMPORT_METRICS[metric]}.`);
    }
  }
  return { values, base, unknownCardPlans };
}

export function applyKqkdImport(sheet: KqkdSheet, day: string, values: Values): KqkdSheet {
  const dates = datablePeriods(sheet);
  const targets = dates.filter(period => period.date === day);
  if (targets.length > 1) throw new Error(`Bảng có nhiều cột cùng ngày ${importDateLabel(day)}.`);
  const id = targets[0]?.id ?? `c${day.replaceAll('-', '')}`;
  if (!targets.length && sheet.columns.some(column => column.id === id)) throw new Error('Mã cột ngày chốt đã được sử dụng.');
  let next = targets.length ? sheet : addValueColumn(sheet, importDateLabel(day), id);
  const nextPeriod = targets.length ? undefined : dates.find(period => period.date > day);
  if (nextPeriod) {
    const columns = next.columns.filter(column => column.id !== id);
    columns.splice(columns.findIndex(column => column.id === nextPeriod.id), 0, next.columns.find(column => column.id === id)!);
    next = { ...next, columns };
  }
  if (values.casaCuoiNgay !== undefined && !next.rows.some(row => row.id === 'casaCuoiNgay')) {
    const rows = [...next.rows];
    const index = rows.findIndex(row => row.id === 'casa');
    rows.splice(index < 0 ? rows.length : index + 1, 0, {
      id: 'casaCuoiNgay', label: IMPORT_METRICS.casaCuoiNgay, unit: 'Triệu đồng', sub: false, cumulative: false, values: {},
    });
    next = { ...next, rows };
  }
  for (const [key, value] of Object.entries(values)) next = setCell(next, key, id, value);
  return next;
}
