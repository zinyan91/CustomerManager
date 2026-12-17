import { fetchCofProgramsAPI, fetchCofRateItemsAPI, fetchCofStandardRatesAPI } from '../../api/cofApi';
import { COF_RATE_COLUMNS, COF_SECTION_LABELS, findActiveCofProgram, type CofSection } from '../../cof';
import { tableBook, tableSheet } from './tableBook';

export async function cofSheets(date: string) {
  const program = findActiveCofProgram(await fetchCofProgramsAPI(), date);
  if (!program?.SourceVerified) throw new Error('Không có biểu COF đã đối chiếu hiệu lực ngày ' + date);
  const [standard, items] = await Promise.all([fetchCofStandardRatesAPI(program.Id),fetchCofRateItemsAPI(program.Id)]);
  const section = (code: string) => COF_SECTION_LABELS[code as CofSection] ?? code;
  const sheets = [];
  if (standard.length) sheets.push(tableSheet('COF ' + program.EffectiveFrom,
    ['Nhóm','Kỳ hạn',...COF_RATE_COLUMNS.map(c => '% ' + c.label)],
    standard.map(row => [section(row.Section),row.TenorLabel,...COF_RATE_COLUMNS.map(c => row[c.key] ?? null)])));
  if (items.length) sheets.push(tableSheet('Đặc thù ' + program.EffectiveFrom,
    ['Nhóm','Phân loại','Khoản mục','% Năm','Công thức','Ghi chú'],
    items.map(r => [section(r.Section),r.GroupLabel ?? '',r.Label,r.RateAnnual ?? null,r.Formula ?? '',r.Note ?? ''])));
  if (!sheets.length) throw new Error('Không có số liệu COF.');
  return { name: 'COF_' + program.EffectiveFrom, sheets };
}

export async function cofBook(date: string) {
  const { name, sheets } = await cofSheets(date);
  return tableBook(name, sheets);
}
