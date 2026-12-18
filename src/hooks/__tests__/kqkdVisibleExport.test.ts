// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { read, utils } from 'xlsx';
import { useReportCenterController } from '../useReportCenterController';
import { defaultKqkdSheet } from '../../lib/businessResult/seed';
import { downloadBytes } from '../../lib/xlsExport';
import { workbookLayouts } from '../../lib/ai/exports/workbookPages';

vi.mock('../../lib/xlsExport', () => ({ downloadBytes: vi.fn() }));

it('xuất đúng cột đã chọn và vẫn tính chênh lệch từ tháng ẩn', async () => {
  const sheet = defaultKqkdSheet();
  const current = { sheet, period: '2026-10-19' };
  localStorage.setItem('cm_kqkd_hidden_columns', JSON.stringify(['show:c20260331','c20260930','plan2026']));
  const { result } = renderHook(() => useReportCenterController('kqkd', current));
  await waitFor(() => expect(result.current.disabled).toBe(false));
  await act(async () => { expect(await result.current.exportSelected()).toBe(true); });
  const bytes = vi.mocked(downloadBytes).mock.calls[0][0] as Uint8Array;
  const rows = utils.sheet_to_json<unknown[]>(read(bytes).Sheets.KQKD, {header:1});
  const header = rows[2];
  expect(header).toContain('31/03/2026');
  expect(header).not.toContain('30/04/2026');
  expect(header).not.toContain('30/09/2026');
  expect(header).not.toContain('KH 2026');
  expect(header).toContain('GAP 2026');
  expect(header).toContain('+/- tháng');
  expect(rows[3][header.indexOf('+/- tháng')]).toBe(Number(sheet.rows[0].values.c20261019) - Number(sheet.rows[0].values.c20260930));
  const pages = [...workbookLayouts(bytes)];
  expect(pages).toHaveLength(1);
  expect(pages[0].page.width).toBeGreaterThan(pages[0].page.height);
  expect(pages[0].bodyHtml).toContain('GAP 2026');
  expect(pages[0].bodyHtml).not.toContain('30/09/2026');
  localStorage.removeItem('cm_kqkd_hidden_columns');
});
