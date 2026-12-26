// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as xlsx from 'xlsx';
import { KpiImportPanel } from '../team/KpiImportPanel';
import { forecastColumns as cols } from '../../lib/kpiForecastImport';
import { KPI_FEE_FIELDS } from '../../types/kpi';

const api = vi.hoisted(() => ({
  fetchKpiBatches: vi.fn(), fetchKpiObservations: vi.fn(), publishKpiImport: vi.fn(),
}));
vi.mock('../../lib/api/kpiObservationApi', () => api);
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const fee = { UserId: 'a', MetricCode: 'service_fees', Amount: 0, Basis: 'month',
  ...Object.fromEntries(KPI_FEE_FIELDS.map(name => [name, 0])) };
const previous = { ...fee, Forecast: { rank: 'RBO3', month: '2026-11', cards: 0 } };
const extra = { UserId: 'a', [cols.rank]: 'RBO3', [cols.month]: '2026-11', [cols.cards]: 2 };

async function preview(saved: boolean, supplement?: Record<string, unknown>) {
  const book = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(book, xlsx.utils.json_to_sheet([fee]), 'KPI');
  if (supplement) xlsx.utils.book_append_sheet(book, xlsx.utils.json_to_sheet([supplement]), 'Dự báo KPI');
  const content = xlsx.write(book, { type: 'array', bookType: 'xlsx' });
  const file = { name: 'test.xlsx', size: content.byteLength, arrayBuffer: async () => content };
  api.fetchKpiBatches.mockResolvedValue([{ Id: 'old', Revision: 1 }, { Id: 'latest', Revision: 2 }]);
  api.fetchKpiObservations.mockResolvedValue(saved ? [previous] : [fee]);
  render(<KpiImportPanel periodId="p" month="2026-11-01" onPublished={vi.fn()}
    definitions={[{ Code: 'service_fees', Unit: 'VND', Aggregation: 'flow', Name: 'Phí', SortOrder: 1 }]}
    members={[{ UserId: 'a', TeamId: 't', FullName: 'A', MembershipId: 'm', TeamRole: 'member', EffectiveFrom: '', EffectiveTo: null }]} />);
  fireEvent.change(screen.getByLabelText('Tệp Excel'), { target: { files: [file] } });
  const publish = await screen.findByRole('button', { name: 'Công bố bản thay thế' });
  expect(api.fetchKpiObservations).toHaveBeenCalledWith(['latest']);
  fireEvent.change(screen.getByLabelText('Mốc dữ liệu'), { target: { value: '2026-11-15' } });
  fireEvent.change(screen.getByLabelText('Lý do công bố'), { target: { value: 'Kiểm thử' } });
  return publish as HTMLButtonElement;
}

it.each([undefined, { ...extra, [cols.cards]: null }, { UserId: 'a', [cols.month]: '2026-11' }])(
  'chặn tệp thiếu dự báo đã công bố, kể cả số 0', async supplement => {
    const publish = await preview(true, supplement);
    expect(screen.getByRole('alert').textContent).toContain('mất dữ liệu dự báo');
    expect(publish.disabled).toBe(true);
    fireEvent.submit(publish.closest('form')!);
    expect(api.publishKpiImport).not.toHaveBeenCalled();
  });

it('cho phép tệp một sheet khi kỳ chưa có dự báo', async () => {
  const publish = await preview(false);
  fireEvent.click(publish);
  await waitFor(() => expect(api.publishKpiImport).toHaveBeenCalledOnce());
  expect(api.publishKpiImport.mock.calls[0][0].rows[0].Forecast).toBeUndefined();
});

it('tệp hai sheet thay giá trị dự báo đúng người và kỳ', async () => {
  const publish = await preview(true, extra);
  fireEvent.click(publish);
  await waitFor(() => expect(api.publishKpiImport).toHaveBeenCalledOnce());
  expect(api.publishKpiImport.mock.calls[0][0]).toMatchObject({ periodId: 'p', revision: 2,
    rows: [{ UserId: 'a', Forecast: { month: '2026-11', rank: 'RBO3', cards: 2 } }] });
});

it('chặn nhầm kỳ', async () => {
  const publish = await preview(true, { ...extra, [cols.month]: '2026-10' });
  expect(screen.getByRole('alert').textContent).toContain('không khớp kỳ');
  expect(publish.disabled).toBe(true);
});
