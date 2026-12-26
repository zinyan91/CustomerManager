import { expect, it, vi } from 'vitest';
import * as xlsx from 'xlsx';
import { forecastTemplate } from '../kpiForecastImport';
import { downloadKpiTemplate, readKpiExcel } from '../kpiExcel';
import { forecastLossErrors, parseKpiImportRows } from '../kpiImport';
import { KPI_FEE_FIELDS } from '../../types/kpi';

vi.mock('xlsx', async importOriginal => ({ ...await importOriginal<typeof xlsx>(), writeFile: vi.fn() }));

it('xuất và đọc lại mẫu thật, giữ số 0 và dự báo cũ theo UserId kể cả PFC', async () => {
  const members = ['a', 'b', 'c'].map(UserId => ({ UserId, FullName: 'Trùng tên', MembershipId: UserId,
    TeamId: 'team', TeamRole: 'member' as const, EffectiveFrom: '2026-01-01', EffectiveTo: null }));
  const definitions = [{ Code: 'service_fees', Name: 'Phí', Unit: 'VND' as const, Aggregation: 'flow' as const, SortOrder: 1 }];
  const previous = ['PFC1', 'RBO2'].map((rank, i) => ({
    UserId: members[i].UserId, MetricCode: 'service_fees', Amount: 0, Forecast: { month: '2026-11', rank, cards: i },
  }));
  await downloadKpiTemplate(definitions, members, forecastTemplate(members, new Set(['b']), previous, '2026-11-01'));
  const book = vi.mocked(xlsx.writeFile).mock.calls[0][0];
  const grid = xlsx.utils.sheet_to_json<(string | number)[]>(book.Sheets.KPI, { header: 1 });
  for (const row of grid.slice(1)) {
    for (const col of ['Amount', ...KPI_FEE_FIELDS]) row[grid[0].indexOf(col)] = 0;
  }
  book.Sheets.KPI = xlsx.utils.aoa_to_sheet(grid);
  const bytes = xlsx.write(book, { type: 'array', bookType: 'xlsx' });
  const read = await readKpiExcel({ size: bytes.byteLength, arrayBuffer: async () => bytes } as File);
  const parsed = parseKpiImportRows(read, definitions, members.map(m => m.UserId));
  expect(parsed.errors).toEqual([]);
  expect(parsed.rows).toHaveLength(3);
  expect(parsed.rows.slice(0, 2)).toMatchObject(previous);
  expect(parsed.rows[2].Forecast).toBeUndefined();
  expect(forecastLossErrors(parsed.rows, previous)).toEqual([]);
});
