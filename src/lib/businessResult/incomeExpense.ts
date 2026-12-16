import type { IncomeReport } from '../../types/businessResult';

export const headings = ['Khoản mục', ...Array.from({length:12}, (_, i) => 'Tháng ' + (i+1)), 'Lũy kế năm'];
const clean = (value: unknown) => String(value ?? '').trim().replace(/\s+/g, ' ');
export function parseIncome(grid: unknown[][]) {
  if (clean(grid[1]?.[0]).toUpperCase() !== 'BÁO CÁO NHANH THU NHẬP CHI PHÍ') return null;
  const unit = clean(grid[0][2]);
  const code = clean(grid[0][3]);
  if (!unit || !/^\d+$/.test(code) || headings.some((h,i) => clean(grid[2]?.[i]).toUpperCase() !== h.toUpperCase()))
    throw new Error('Thiếu đơn vị hoặc sai cột tháng và lũy kế năm.');
  const rows = grid.slice(3).flatMap((row,index) => {
    if (!row.slice(0,14).some(v => clean(v))) return [];
    const label = clean(row[0]);
    if (!label) throw new Error('Thiếu khoản mục dòng ' + (index+4));
    const values = headings.slice(1).map((h,i) => {
      const v = row[i+1];
      if (v == null || v === '') return null;
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(label + ' – ' + h + ' không phải số.');
      return v;
    });
    return [{label, values}];
  });
  if (!['A. THU HOẠT ĐỘNG','B. CHI HOẠT ĐỘNG','E. LN trước thuế TNDN'].every(key => rows.some(r => r.label === key && r.values.some(v => v !== null))))
    throw new Error('Thiếu dòng thu, chi hoặc lợi nhuận trước thuế.');
  return {unit, code, rows};
}

export function incomeText(reports: IncomeReport[] = [], day = '') {
  const selected = day || reports[0]?.day;
  return reports.filter(r => r.day === selected).map(r =>
    ['Thu nhập và chi phí (đồng) ' + r.unit + ' ' + r.code + ' ' + r.day,
      headings.join('|'), ...r.rows.map(row => [row.label,...row.values].join('|'))].join('\n')
  ).join('\n') || 'Chưa có báo cáo thu nhập và chi phí cho kỳ này.';
}
