import { expect, it } from 'vitest';
import type { KqkdSheet } from '../../types/businessResult';
import { withReportedProfit } from './reportedProfit';
import { cellValue } from './sheet';

it('uses closed months, annual profit for GAP and leaves later periods blank', () => {
  const sheet: KqkdSheet = {
    title: '', subtitle: '', unitNote: '',
    columns: ['31/01/2026','28/02/2026','01/03/2026','KH 2026'].map((label,i) => ({ id: String(i), label, kind: 'value' })),
    rows: [{ id: 'loiNhuan', label: 'Lợi nhuận', sub: false, cumulative: false, unit: 'Triệu đồng', values: { 2: 0, 3: 10 } }],
    incomeReports: [{ day: '2026-02-28', code: '2002', unit: '', rows: [
      { label: 'E. LN trước thuế TNDN', values: [3000000,-1000000,...Array(10).fill(0),2000000] },
    ] }],
  };
  sheet.columns.push({ kind: 'gap', id: 'gap', label: 'GAP', plan: '3' });
  expect(withReportedProfit(sheet,'2026-01-31')).toBe(sheet);
  const view = withReportedProfit(sheet,'2026-03-01');
  expect(view.rows[0].values).toEqual({0:3,1:2,2:null,3:10});
  expect(view.rows[1].values).toEqual({0:3,1:-1,2:null});
  expect(cellValue(view,view.rows[0],view.columns[4])).toBe(8);
  expect(sheet.rows[0].values[2]).toBe(0);
});
