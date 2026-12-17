// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { notifyReportSaved } from '../../lib/reports/reportRefresh';
import { afterEach, expect, it, vi, beforeEach } from 'vitest';
import * as xlsx from 'xlsx';
import { KpiReconciliationTable } from '../team/KpiReconciliationTable';
import { parseReconciliation } from '../../lib/kpiReconciliation';

vi.mock('../../context/FormatSettingsContext', () => ({
  useFormatSettings: () => ({ formatSettings: { numberStyle: 'en', decimalDigits: 1, percentDigits: 3 } }),
}));

const api = vi.hoisted(() => ({ fetchReconciliations: vi.fn(), saveReconciliations: vi.fn() }));
vi.mock('../../lib/api/kpiReconciliationApi', () => api);
beforeEach(() => { api.fetchReconciliations.mockResolvedValue([]); });
afterEach(cleanup);

function fixture() {
  const header = Array.from({ length: 81 }, (_, i) => 'Cột ' + String.fromCharCode(65+i));
  header.splice(6, 6, 'Khu vực', 'Mã TTKD', 'Tên TTKD', 'Mã NV', 'Số CIF', 'Họ và tên');
  header[13] = 'Ngày vào làm';
  header[16] = 'Thâm niên';
  header[65] = 'SRBO quản lý';
  header[18] = 'TH- Tổng điểm';
  for (let i = 21; i <= 33; i++) {
    header[i] = 'TH - ' + String.fromCharCode(65+i);
    header[i+18] = header[i].replace('TH - ', 'Điểm - ');
  }
  const person = (unit: string, name: string) => {
    const row = Array<unknown>(81).fill(null);
    row[8] = unit;
    row[9] = '001';
    row[11] = name;
    row[21] = 0;
    return row;
  };
  return [[1],[],header,[],[],header,person('TTKD Nguyễn Ảnh Thủ','An'),person('TTKD khác','Bình')];
}

it('tự tải kỳ vừa lưu từ Trợ lý cho đúng team', async () => {
  render(<KpiReconciliationTable teamId="team" />);
  await screen.findByText('Chưa có dữ liệu đối soát.');
  const report = await parseReconciliation('30112026.xlsx', fixture());
  api.fetchReconciliations.mockResolvedValue([report, { ...report, month: '2026-09' }]);
  act(() => notifyReportSaved({ kind: 'kpi', teamId: 'team', period: '2026-09' }));
  const select = await screen.findByLabelText('Tháng đối soát') as HTMLSelectElement;
  expect(select.value).toBe('2026-09');
});

it('lọc đơn vị trước khi kiểm tra trùng mã và giữ số 0', async () => {
  const rows = fixture();
  const report = await parseReconciliation('31102026.xlsm', rows);
  expect(report.month).toBe('2026-10');
  expect(report.labels.join(' ')).not.toMatch(/TTKD|Khu vực|Tổng điểm/);
  expect(report.data).toHaveLength(1);
  expect(report.data[0][report.labels.indexOf('TH - V')]).toBe(0);
  await expect(parseReconciliation('31102026.xlsm', [...rows, rows[6]])).rejects.toThrow(/trùng mã/);
});

it('mở nhiều kỳ và chuyển tháng trong bảng đối soát', async () => {
  const book = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(book, xlsx.utils.aoa_to_sheet(fixture()), 'DSNS');
  const arrayBuffer = async () => xlsx.write(book, { type: 'array', bookType: 'xlsx' });
  render(<KpiReconciliationTable teamId="team" />);
  await screen.findByText('Chưa có dữ liệu đối soát.');
  fireEvent.change(screen.getByLabelText('Nhập và lưu KPI'), { target: {
    files: ['30092026.xlsx','30112026.xlsx'].map(name => ({ name, arrayBuffer })),
  }});
  const select = await screen.findByLabelText('Tháng đối soát') as HTMLSelectElement;
  expect(api.saveReconciliations).toHaveBeenCalledWith('team', expect.any(Array));
  expect(select.value).toBe('2026-11');
  fireEvent.change(select, { target: { value: '2026-09' } });
  expect(select.value).toBe('2026-09');
  expect(screen.queryByText('001')).toBeNull();
  expect(screen.queryByText('Bình')).toBeNull();
});

it('tự hiện kỳ đã lưu khi mở trang và giữ dữ liệu khi lưu lỗi', async () => {
  const report = await parseReconciliation('30112026.xlsx', fixture());
  api.fetchReconciliations.mockResolvedValue([report]);
  api.saveReconciliations.mockRejectedValueOnce(new Error('Lỗi ghi dữ liệu'));
  render(<KpiReconciliationTable teamId="team" />);
  await screen.findByText('An');
  expect(api.fetchReconciliations).toHaveBeenCalledWith('team');
  const book = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(book, xlsx.utils.aoa_to_sheet(fixture()), 'DSNS');
  const arrayBuffer = async () => xlsx.write(book, { type: 'array', bookType: 'xlsx' });
  fireEvent.change(screen.getByLabelText('Nhập và lưu KPI'), {
    target: { files: [{ name: '31102026.xlsx', arrayBuffer }] },
  });
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Lỗi ghi dữ liệu'));
  expect((screen.getByLabelText('Tháng đối soát') as HTMLSelectElement).value).toBe('2026-11');
});

it('chỉ giữ họ tên và điểm ở tab Điểm, dùng định dạng đã chọn ở cả hai tab', async () => {
  const rows = fixture();
  rows[5][19] = '% HT Kế hoạch';
  rows[6][19] = 0.12345;
  rows[6][21] = 1234.56;
  rows[6][39] = 45.67;
  api.fetchReconciliations.mockResolvedValue([await parseReconciliation('30112026.xlsx', rows)]);
  render(<KpiReconciliationTable teamId="team" />);
  await screen.findByText('1,234.6');
  expect(screen.getByText('12.345%')).toBeTruthy();
  expect(screen.queryByText(/Ngày vào làm|Thâm niên|SRBO quản lý/)).toBeNull();
  expect(screen.queryByText('Điểm - V')).toBeNull();
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Điểm' }), { button: 0 });
  expect(screen.getByText('An')).toBeTruthy();
  expect(screen.getByText('45.7')).toBeTruthy();
  expect(screen.getAllByRole('columnheader')).toHaveLength(14);
  expect(screen.queryByText('TH - V')).toBeNull();
  expect(screen.queryByText('Số CIF')).toBeNull();
});
