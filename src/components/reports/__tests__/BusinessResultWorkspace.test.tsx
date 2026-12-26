// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { KqkdRecord, KqkdSheet } from '../../../types/businessResult';
import { notifyReportSaved } from '../../../lib/reports/reportRefresh';

const h = vi.hoisted(() => ({
  fetchSheet: vi.fn(),
  saveSheet: vi.fn(),
  fetchIsEditor: vi.fn(),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-admin' }, isAdmin: true }),
}));

vi.mock('../../../lib/api/businessResultApi', () => ({
  KqkdConflictError: class extends Error {},
  fetchKqkdSheetAPI: h.fetchSheet,
  saveKqkdSheetAPI: h.saveSheet,
  fetchIsKqkdEditorAPI: h.fetchIsEditor,
  fetchKqkdEditorIdsAPI: vi.fn().mockResolvedValue([]),
  addKqkdEditorAPI: vi.fn(),
  removeKqkdEditorAPI: vi.fn(),
}));

vi.mock('../../../lib/api/userAdminApi', () => ({
  listAdminUsers: vi.fn().mockResolvedValue([]),
}));

import { useBusinessResultSheet } from '../../../hooks/useBusinessResultSheet';
import { BusinessResultWorkspace } from '../BusinessResultWorkspace';

function makeSheet(): KqkdSheet {
  return {
    title: 'BÁO CÁO NHANH KẾT QUẢ KINH DOANH',
    subtitle: 'Kết quả kinh doanh lũy kế',
    unitNote: 'ĐVT: Triệu đồng',
    columns: [
      { id: 'c20261031', kind: 'value', label: '31/10/2026' },
      { id: 'c20261125', kind: 'value', label: '25/11/2026' },
      { id: 'diffWeek', kind: 'diff', label: '+/- tuần', minuend: 'c20261125', subtrahend: 'c20261031' },
    ],
    rows: [
      {
        id: 'duNo',
        label: 'Dư nợ',
        unit: 'Triệu đồng',
        sub: false,
        cumulative: false,
        values: { c20261031: 349_899, c20261125: 331_682 },
      },
    ],
  };
}

function Harness({ dashboard = false }: { dashboard?: boolean }) {
  const ctrl = useBusinessResultSheet();
  return <BusinessResultWorkspace ctrl={ctrl} dashboard={dashboard} />;
}

it('đọc lại bảng KQKD sau khi Felix lưu số liệu', async () => {
  render(<Harness />);
  await screen.findByRole('columnheader', { name: '25/11/2026' });
  const sheet = makeSheet();
  sheet.columns.push({ id: 'c20261209', kind: 'value', label: '09/12/2026' });
  h.fetchSheet.mockResolvedValue({ sheet, version: 4, updatedAt: null });
  notifyReportSaved({ kind: 'kqkd' });
  expect(await screen.findByRole('columnheader', { name: '09/12/2026' })).toBeTruthy();
});

beforeEach(() => {
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  });
  const initial: KqkdRecord = {
    sheet: makeSheet(),
    version: 3,
    updatedAt: '2026-11-25T10:00:00Z',
  };
  h.fetchSheet.mockReset().mockResolvedValue(initial);
  h.saveSheet.mockReset().mockImplementation(async (sheet: KqkdSheet, version: number | null) => ({
    sheet,
    version: (version ?? 0) + 1,
    updatedAt: '2026-12-01T08:00:00Z',
  }));
  h.fetchIsEditor.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BusinessResultWorkspace', () => {
  it('nhớ cột ẩn khi mở lại, vẫn tính chênh lệch và cho bật lại cột để sửa', async () => {
    const screenView = render(<Harness />);
    await screen.findByText('331.682');
    fireEvent.click(screen.getByRole('button', { name: 'Hiển thị bảng' }));
    const picker = await screen.findByRole('dialog', { name: 'Hiển thị bảng' });
    fireEvent.click(within(picker).getByRole('checkbox', { name: '31/10/2026' }));
    expect(screen.queryByRole('columnheader', { name: '31/10/2026' })).toBeNull();
    expect(screen.getAllByText('(18.217)')[0]).toBeTruthy();
    screenView.unmount();

    render(<Harness />);
    await screen.findByText('331.682');
    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    expect(screen.queryByLabelText('Dư nợ – 31/10/2026')).toBeNull();
    expect(screen.getByLabelText('Dư nợ – 25/11/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hiển thị bảng' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hiện tất cả cột' }));
    expect(screen.getByLabelText('Dư nợ – 31/10/2026')).toBeTruthy();
    expect(h.saveSheet).not.toHaveBeenCalled();
  });

  it('hiển thị chiều chọn Từ mốc -> Đến mốc cho cột +/- tuần và tính số âm khi giảm dư nợ', async () => {
    render(<Harness />);

    expect(await screen.findByRole('columnheader', { name: '25/11/2026' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: '+/- tuần' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: '+/- tháng' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Tuần/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));

    const fromSelect = screen.getByLabelText('Từ mốc') as HTMLSelectElement;
    const toSelect = screen.getByLabelText('Đến mốc') as HTMLSelectElement;
    expect(fromSelect.value).toBe('c20261031');
    expect(toSelect.value).toBe('c20261125');

    const headerWrapper = fromSelect.parentElement!;
    const children = Array.from(headerWrapper.children);
    expect(children[0]).toBe(fromSelect);
    expect(children[1].textContent).toBe('→');
    expect(children[2]).toBe(toSelect);

    fireEvent.click(screen.getByRole('button', { name: 'Thêm cột chênh lệch' }));
    const form = screen.getByLabelText('Tên cột chênh lệch').closest('form')!;
    const formFrom = within(form).getByLabelText('Từ mốc') as HTMLSelectElement;
    const formTo = within(form).getByLabelText('Đến mốc') as HTMLSelectElement;
    expect(formFrom.value).toBe('c20261031');
    expect(formTo.value).toBe('c20261125');
    expect(formFrom.closest('label')?.className).toContain('w-48');
    expect(formTo.closest('label')?.className).toContain('w-48');

    const choice = within(form).getByRole('combobox', { name: 'Tên cột chênh lệch' });
    expect(within(choice).getAllByRole('option').map(o => o.textContent)).toEqual(['+/- tuần', '+/- tháng']);
    fireEvent.change(choice, { target: { value: '+/- tuần' } });
    expect(within(form).getByRole('button', { name: 'Cập nhật' })).toBeTruthy();
    fireEvent.change(choice, { target: { value: '+/- tháng' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Thêm' }));

    expect(screen.getAllByText('(18.217)').length).toBe(2);
  });

  it('thêm cột số liệu dùng DateInput tự định dạng ngày dd/mm/yyyy và có lịch chọn ngày', async () => {
    render(<Harness />);
    await screen.findByText('331.682');

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm cột số liệu' }));

    const dateField = screen.getByLabelText('Tên cột (mốc ngày)') as HTMLInputElement;
    expect(dateField.value).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(screen.getByTitle('Chọn ngày')).toBeTruthy();

    fireEvent.change(dateField, { target: { value: '' } });
    fireEvent.change(dateField, { target: { value: '05122026' } });
    expect(dateField.value).toBe('05/12/2026');

    fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect(screen.getByLabelText('Tên cột 05/12/2026').closest('th')).toBeTruthy();
    expect((screen.getByLabelText('Đến mốc') as HTMLSelectElement).selectedOptions[0].text).toBe('05/12/2026');
    expect((screen.getByLabelText('Từ mốc') as HTMLSelectElement).selectedOptions[0].text).toBe('25/11/2026');
  });

  it('bấm nút Làm mới nạp lại số liệu mới từ người dùng khác mà không cần tải lại trang', async () => {
    render(<Harness />);
    await screen.findByText('331.682');

    const updated = makeSheet();
    updated.rows[0].values.c20261125 = 410_000;
    h.fetchSheet.mockResolvedValueOnce({
      sheet: updated,
      version: 4,
      updatedAt: '2026-12-02T09:00:00Z',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));

    expect(await screen.findByText('410.000')).toBeTruthy();
    expect(h.fetchSheet).toHaveBeenCalledTimes(2);
  });

  it('bỏ bước Xong sửa: gõ số mới chưa cần blur rồi bấm Lưu là lưu thẳng và thoát chế độ sửa', async () => {
    render(<Harness />);
    await screen.findByText('331.682');

    expect(screen.queryByRole('button', { name: 'Xong sửa' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    expect(screen.queryByRole('button', { name: 'Xong sửa' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeTruthy();

    const cellInput = screen.getByLabelText('Dư nợ – 25/11/2026') as HTMLInputElement;
    fireEvent.focus(cellInput);
    fireEvent.change(cellInput, { target: { value: '355000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(h.saveSheet).toHaveBeenCalledTimes(1));
    const [savedSheet, prevVersion] = h.saveSheet.mock.calls[0] as [KqkdSheet, number];
    expect(prevVersion).toBe(3);
    expect(savedSheet.rows[0].values.c20261125).toBe(355_000);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Sửa bảng' })).toBeTruthy());
    expect(screen.queryByLabelText('Dư nợ – 25/11/2026')).toBeNull();
    expect(screen.getByText('355.000')).toBeTruthy();
    expect(screen.getAllByText('5.101')[0]).toBeTruthy();
  });

  it('bấm Hủy khi đang sửa sẽ hoàn tác số cũ và thoát chế độ sửa ngay', async () => {
    render(<Harness />);
    await screen.findByText('331.682');

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    const cellInput = screen.getByLabelText('Dư nợ – 25/11/2026');
    fireEvent.focus(cellInput);
    fireEvent.change(cellInput, { target: { value: '400000' } });

    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(h.saveSheet).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sửa bảng' })).toBeTruthy();
    expect(screen.getByText('331.682')).toBeTruthy();
    expect(screen.getAllByText('(18.217)')[0]).toBeTruthy();
  });

  it('ô "Hiện dòng đang ẩn" ở chế độ xem bật lại dòng ẩn và dòng con, không lưu gì', async () => {
    const sheet = makeSheet();
    sheet.rows.push(
      { id: 'thuPhi', label: 'Thu phí', unit: 'Triệu đồng', sub: false, cumulative: true, hidden: true, values: {} },
      { id: 'thuPhiQuay', label: 'Phí tại quầy', unit: 'Triệu đồng', sub: true, cumulative: true, values: {} },
    );
    h.fetchSheet.mockResolvedValue({ sheet, version: 3, updatedAt: '2026-11-25T10:00:00Z' });
    render(<Harness />);
    await screen.findByText('331.682');

    expect(screen.queryByText('Thu phí')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    expect(screen.queryByDisplayValue('Thu phí')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hiển thị bảng' }));
    const toggle = await screen.findByRole('checkbox', { name: 'Hiện dòng đang ẩn (1)' }) as HTMLInputElement;
    expect(toggle.checked).toBe(false);

    fireEvent.click(toggle);
    expect(screen.getByDisplayValue('Thu phí')).toBeTruthy();
    expect(screen.getByDisplayValue('Phí tại quầy')).toBeTruthy();

    fireEvent.click(toggle);
    expect(screen.queryByDisplayValue('Thu phí')).toBeNull();
    expect(h.saveSheet).not.toHaveBeenCalled();
  });

  it('không có dòng ẩn thì không hiện ô "Hiện dòng đang ẩn"', async () => {
    render(<Harness />);
    await screen.findByText('331.682');
    fireEvent.click(screen.getByRole('button', { name: 'Hiển thị bảng' }));
    expect(screen.queryByText(/Hiện dòng đang ẩn/)).toBeNull();
  });

  it('Tổng quan hiển thị đầy đủ giống Trung tâm báo cáo và đồng bộ cột ẩn hai chiều', async () => {
    const { getByTestId } = render(<><div data-testid="report-center"><Harness /></div><div data-testid="dashboard"><Harness dashboard /></div></>);
    const reportCenter = within(getByTestId('report-center'));
    const dashboard = within(getByTestId('dashboard'));
    await dashboard.findByRole('columnheader', { name: '31/10/2026' });
    expect(dashboard.getByRole('button', { name: 'Hiển thị bảng' })).toBeTruthy();
    expect(dashboard.queryByRole('button', { name: 'Nhập CSV/Excel' })).toBeNull();
    expect(dashboard.getByRole('button', { name: 'Xuất Excel' })).toBeTruthy();

    fireEvent.click(reportCenter.getByRole('button', { name: 'Hiển thị bảng' }));
    const picker = await screen.findByRole('dialog', { name: 'Hiển thị bảng' });
    fireEvent.click(within(picker).getByRole('checkbox', { name: '31/10/2026' }));
    expect(dashboard.queryByRole('columnheader', { name: '31/10/2026' })).toBeNull();
    expect(dashboard.getByRole('columnheader', { name: '25/11/2026' })).toBeTruthy();

    fireEvent.click(dashboard.getByRole('button', { name: 'Hiển thị bảng' }));
    const dashboardPicker = await screen.findByRole('dialog', { name: 'Hiển thị bảng' });
    fireEvent.click(within(dashboardPicker).getByRole('button', { name: 'Hiện tất cả cột' }));
    expect(reportCenter.getByRole('columnheader', { name: '31/10/2026' })).toBeTruthy();
    expect(dashboard.getByRole('columnheader', { name: '31/10/2026' })).toBeTruthy();
  });

  it('chặn lưu và báo lỗi nếu còn ô số liệu sai định dạng', async () => {
    render(<Harness />);
    await screen.findByText('331.682');

    fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
    const cellInput = screen.getByLabelText('Dư nợ – 25/11/2026');
    fireEvent.focus(cellInput);
    fireEvent.change(cellInput, { target: { value: 'abc' } });

    expect(cellInput.getAttribute('aria-invalid')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(h.saveSheet).not.toHaveBeenCalled();
    expect((await screen.findByRole('alert')).textContent).toContain('chưa đúng định dạng');
    expect(screen.getByLabelText('Dư nợ – 25/11/2026')).toBeTruthy();
  });
});

it('cập nhật mốc của cột tuần rồi lưu mà không nhân đôi cột', async () => {
  const sheet = makeSheet();
  sheet.columns.unshift({ id: 'c20260930', kind: 'value', label: '30/09/2026' });
  sheet.rows[0].values.c20260930 = 331_000;
  h.fetchSheet.mockResolvedValue({ sheet, version: 3, updatedAt: null });
  render(<Harness />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sửa bảng' }));
  expect(screen.getByRole('combobox', { name: 'Tên cột +/- tuần' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Thêm cột chênh lệch' }));
  const form = within(screen.getByLabelText('Tên cột chênh lệch').closest('form')!);
  fireEvent.change(form.getByLabelText('Tên cột chênh lệch'), { target: { value: '+/- tuần' } });
  fireEvent.change(form.getByLabelText('Từ mốc'), { target: { value: 'c20260930' } });
  fireEvent.click(form.getByRole('button', { name: 'Cập nhật' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  expect(await screen.findByRole('columnheader', { name: '+/- tuần' })).toBeTruthy();
  expect(screen.getByText('682')).toBeTruthy();
  const [saved] = h.saveSheet.mock.calls[0] as [KqkdSheet];
  expect(saved.columns.filter(c => c.label === '+/- tuần')).toHaveLength(1);
});

it.each([true, false])('không lặp tiêu đề báo cáo, vẫn sửa được tên và mô tả khi dashboard=%s', async dashboard => {
  render(<Harness dashboard={dashboard} />);
  await screen.findByText('331.682');
  const sheet = makeSheet();
  expect(screen.queryByText(sheet.title)).toBeNull();
  expect(screen.queryByText(sheet.subtitle)).toBeNull();
  expect(screen.queryByText(sheet.unitNote)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sửa bảng' }));
  expect(screen.getByDisplayValue(sheet.title)).toBeTruthy();
  expect(screen.getByDisplayValue(sheet.subtitle)).toBeTruthy();
});

it('đưa năm nút lên tiêu đề, giữ thao tác sửa và bỏ khung cuộn dọc của bảng', async () => {
  const host = document.createElement('div');
  function Page() {
    const ctrl = useBusinessResultSheet();
    return <BusinessResultWorkspace ctrl={ctrl} actionsHost={host} />;
  }
  render(<Page />);
  const region = await screen.findByRole('region', { name: 'Bảng kết quả kinh doanh' });
  expect(region.closest('.report-table-scroll')).toBeNull();
  expect(within(host).getAllByRole('button').map(b => b.textContent)).toEqual([
    'Quyền sửa', 'Sửa bảng', 'Hiển thị bảng', 'Làm mới', 'Xuất Excel',
  ]);
  fireEvent.click(within(host).getByRole('button', { name: 'Sửa bảng' }));
  expect(screen.getByLabelText('Đơn vị tính')).toBeTruthy();
  expect(within(host).getByRole('button', { name: 'Lưu' })).toBeTruthy();
});

it('đổi ngày chốt chỉ lọc báo cáo đang xem', async () => {
  render(<Harness />);
  const picker = await screen.findByLabelText('Ngày chốt');
  expect(screen.queryByRole('article')).toBeNull();
  fireEvent.change(picker, { target: { value: '2026-10-31' } });
  expect(screen.queryByRole('columnheader', { name: '25/11/2026' })).toBeNull();
  expect(screen.getByRole('columnheader', { name: '31/10/2026' })).toBeTruthy();
  expect(h.saveSheet).not.toHaveBeenCalled();
});

it('giữ cuối năm 2025, bốn tháng trước và ngày chốt, cho phép mở lại tháng cũ', async () => {
  const sheet = makeSheet();
  sheet.columns.unshift(...['31/12/2025', '31/05/2026', '30/06/2026', '31/07/2026', '31/08/2026', '30/09/2026']
    .map(label => ({ id: label, kind: 'value' as const, label })));
  h.fetchSheet.mockResolvedValue({ sheet, version: 4, updatedAt: null });
  render(<Harness />);
  await screen.findByRole('columnheader', { name: '31/12/2025' });
  expect(screen.queryByRole('columnheader', { name: '30/06/2026' })).toBeNull();
  expect(screen.getByRole('columnheader', { name: '31/07/2026' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Hiển thị bảng' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '30/06/2026' }));
  expect(screen.getByRole('columnheader', { name: '30/06/2026' })).toBeTruthy();
});

it('mặc định mở bảng, chọn biểu đồ và quay về đúng ngày chốt', async () => {
  render(<Harness />);
  const change = await screen.findByRole('button', { name: 'Biểu đồ biến động' });
  expect(screen.getByRole('columnheader', { name: '25/11/2026' })).toBeTruthy();
  fireEvent.click(change);
  expect(screen.queryByRole('table')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Năm' }));
  expect(screen.getByText('T12')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tháng' }));
  fireEvent.change(screen.getByLabelText('Kỳ biến động'), { target: { value: '2026-10-31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Bảng chi tiết' }));
  expect(screen.getByRole('columnheader', { name: '31/10/2026' })).toBeTruthy();
  expect(screen.queryByRole('columnheader', { name: '25/11/2026' })).toBeNull();
  expect(h.saveSheet).not.toHaveBeenCalled();
});
