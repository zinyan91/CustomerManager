// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { LoanPortfolioTable } from '../LoanPortfolioTable';
import type { PortfolioTable } from '../../../lib/reports/loanPortfolioTables';

afterEach(cleanup);

const table: PortfolioTable = {
  id: 'secured', title: 'Vay có TSBĐ', sheetName: 'Vay_Co_TSBD',
  columns: [
    { header: 'STT', width: 6, kind: 'center', sum: false },
    { header: 'Mã CIF KH', width: 14, kind: 'center', sum: false },
    { header: 'Họ tên KH', width: 28, kind: 'text', sum: false },
    { header: 'Ngày kết thúc GNN', width: 16, kind: 'center', sum: false },
    { header: 'Dư nợ hiện hữu (VNĐ)', width: 20, kind: 'money', sum: true },
  ],
  rows: [[
    { value: 1, tone: null }, { value: 'CIF001', tone: null }, { value: 'Nguyễn Văn A', tone: null },
    { value: '01/08/2026', tone: 'warn' }, { value: 150_000_000, tone: null },
  ]],
  totals: [null, null, null, null, 150_000_000],
};

describe('LoanPortfolioTable — rê chuột vào dòng', () => {
  it('cả dòng đổi nền đậm và có viền nhấn, kể cả ba cột cố định; ô tô màu giữ màu và vẫn có viền', () => {
    render(<LoanPortfolioTable table={table} />);
    const name = screen.getByText('Nguyễn Văn A');
    const row = name.closest('tr')!;
    expect(row.className).toContain('group');
    for (const cell of Array.from(row.querySelectorAll('td'))) {
      expect(cell.className).toContain('group-hover:shadow-');
    }
    expect(name.className).toContain('group-hover:bg-accent-soft');
    const toned = screen.getByText('01/08/2026');
    expect(toned.className).toContain('bg-warn-soft');
    expect(toned.className).not.toContain('group-hover:bg-accent-soft');
  });

  it('ngày còn xa dùng nền thường và chỉ đổi màu khi rê chuột', () => {
    const rows = table.rows.map(row => row.map(cell =>
      cell.tone === 'warn' ? { ...cell, tone: 'pos' as const } : cell));
    render(<LoanPortfolioTable table={{ ...table, rows }} />);
    const date = screen.getByText('01/08/2026');
    expect(date.className).not.toContain('bg-pos-soft');
    expect(date.className).not.toContain('text-pos');
    expect(date.className).toContain('group-hover:bg-accent-soft');
  });

  it('dòng TỔNG CỘNG không đổi khi rê chuột', () => {
    render(<LoanPortfolioTable table={table} />);
    expect(screen.getByText('TỔNG CỘNG').closest('tr')!.className).not.toContain('group');
  });
});

it('chỉ ẩn các cột dành cho Excel, giữ ô gộp và tổng đúng cột', () => {
  const hidden = ['Thời hạn GNN', 'Thời hạn HĐTD', 'Hiệu lực định giá', 'Số ngày còn lại'];
  const columns = [...table.columns, ...hidden.map(header => ({ ...table.columns[3], header }))];
  const rows = [2, 0].map(span => table.rows[0].map((cell, i) => i < 3 ? { ...cell, rowSpan: span } : cell));
  render(<LoanPortfolioTable table={{ ...table, columns, rows }} />);
  for (const label of hidden) expect(screen.queryByText(label)).toBeNull();
  expect(screen.getByText('CIF001').getAttribute('rowspan')).toBe('2');
  expect(screen.getByText('TỔNG CỘNG').getAttribute('colspan')).toBe('4');
});

it('chỉ hiện phần GNN sau dấu gạch chéo và giữ nguyên mã không theo mẫu', () => {
  const columns = [...table.columns, { ...table.columns[3], header: 'Số KUNN (GNN)' }];
  const rows = ['2026/HD/GNN-01', 'HD/Khác'].map(value => [...table.rows[0], { value, tone: null }]);
  render(<LoanPortfolioTable table={{ ...table, columns, rows, totals: [...table.totals, null] }} />);
  expect(screen.getByText('GNN-01')).toBeTruthy();
  expect(screen.getByText('HD/Khác')).toBeTruthy();
});

it('giữ ô khách hàng gộp ở nền thường và hiện HĐTD riêng trên từng dòng GNN', () => {
  const columns = [...table.columns.slice(0, 3), ...['Số HĐTD gốc', 'Số KUNN (GNN)'].map(header => ({
    ...table.columns[3], header,
  }))];
  const rows = ['HD-01', 'HD-01', 'HD-02'].map((value, i) => [
    ...table.rows[0].slice(0, 3).map(cell => ({ ...cell, rowSpan: i ? 0 : 3 })),
    { value, tone: null, rowSpan: [2, 0, 1][i] },
    { value: value + '/GNN-0' + (i + 1), tone: null },
  ]);
  render(<LoanPortfolioTable table={{ ...table, columns, rows, totals: columns.map(() => null) }} />);
  for (const cell of screen.getByText('Nguyễn Văn A').closest('tr')!.querySelectorAll('td[rowspan="3"]')) {
    expect(cell.className).toContain('bg-panel');
    expect(cell.className).not.toContain('group-hover:');
  }
  expect(screen.getByText('Nguyễn Văn A').getAttribute('rowspan')).toBe('3');
  expect(screen.getAllByText('HD-01')).toHaveLength(2);
  for (const [index, number] of ['HD-01', 'HD-01', 'HD-02'].entries()) {
    const cell = screen.getByText('GNN-0' + (index + 1)).previousElementSibling!;
    expect(cell.textContent).toBe(number);
    expect(cell.hasAttribute('rowspan')).toBe(false);
    expect(cell.className).toContain('group-hover:bg-accent-soft');
  }
});

it('thu gọn cột Loại TSBĐ và cho phép tên dài xuống dòng', () => {
  const columns = [...table.columns, { ...table.columns[2], header: 'Loại TSBĐ', width: 20 }];
  const rows = [[...table.rows[0], { value: 'Phương tiện vận tải', tone: null }]];
  render(<LoanPortfolioTable table={{ ...table, columns, rows }} />);
  expect(screen.getByText('Loại TSBĐ').closest('th')!.style.width).toBe('6rem');
  expect(screen.getByText('Phương tiện vận tải').className).toContain('whitespace-normal');
});

it.each([
  ['Hạn mức tín dụng', 'HMTD'],
  ['Cho vay từng lần', 'Từng lần'],
  ['Thấu chi', 'Thấu chi'],
])('hiển thị phương thức vay %s thành %s', (method, label) => {
  const columns = [...table.columns, { ...table.columns[2], header: 'Phương thức vay' }];
  const rows = [[...table.rows[0], { value: method, tone: null }]];
  render(<LoanPortfolioTable table={{ ...table, columns, rows }} />);
  const header = screen.getByText('Phương thức vay').closest('th')!;
  expect(header.style.width).toBe('5.5rem');
  expect(header.style.minWidth).toBe('5.5rem');
  expect(screen.getByText(label)).toBeTruthy();
});
