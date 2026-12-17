// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IncomeWorkspace } from '../IncomeWorkspace';

const account = vi.hoisted(() => ({ id: 'a', selections: new Map<string, string[]>(), error: '' }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: account.id } }) }));
vi.mock('../../../lib/supabase', () => ({ supabase: { from: () => ({
  select: () => ({ eq: (_column: string, id: string) => ({ maybeSingle: async () => ({
    data: account.selections.has(id) ? { Hidden: account.selections.get(id) } : null,
  }) }) }),
  upsert: async ({ UserId, Hidden }: { UserId: string; Hidden: string[] }) => {
    if (account.error) return { error: { message: account.error } };
    account.selections.set(UserId, Hidden);
    return {};
  },
}) } }));
vi.mock('../../../lib/api/businessResultApi', () => ({
  fetchKqkdSheetAPI: async () => ({sheet:{incomeReports:[{
    day:'2026-11-30',code:'01',unit:'PGD',
    rows:[{label:'Chi khác',values:[0,12,23,null,null,null,null,null,null,null,null,null,35]},{label:'Chi khác',values:[-2]}],
  }]}}),
}));

it('ẩn riêng dòng trùng tên, giữ lựa chọn khi mở lại và cho hiện lại', async () => {
  const storage = new Map<string,string>();
  vi.stubGlobal('localStorage', {getItem: storage.get.bind(storage), setItem: storage.set.bind(storage)});
  const first = render(<IncomeWorkspace />);
  const open = async () => fireEvent.click(await screen.findByRole('button', { name: 'Hiển thị bảng' }));
  await open();
  fireEvent.click(screen.getByRole('checkbox', {name: 'Tháng 2'}));
  fireEvent.click(screen.getByRole('checkbox', {name: 'Lũy kế năm'}));
  expect(screen.queryByRole('columnheader', {name: 'Tháng 2'})).toBeNull();
  expect(screen.queryByText('12')).toBeNull();
  expect(screen.queryByText('35')).toBeNull();
  expect(screen.getAllByRole('cell')[2].textContent).toBe('23');
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getAllByRole('checkbox', { name: 'Chi khác' })[0]);
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByText('-2')).toBeTruthy();
  first.unmount();
  storage.clear();
  const next = render(<IncomeWorkspace />);
  await open();
  expect(screen.queryByText('0')).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Hiện tất cả dòng'}));
  expect(screen.getByText('0')).toBeTruthy();
  expect(screen.queryByText('12')).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Hiện tất cả cột'}));
  expect(screen.getByText('12')).toBeTruthy();
  expect(screen.getByText('35')).toBeTruthy();
  await waitFor(() => expect(account.selections.get('a')).toEqual([]));
  next.unmount();
  vi.unstubAllGlobals();
});

it('nhập lựa chọn cũ một lần, tách tài khoản và giữ cấu hình hiện tất cả', async () => {
  account.id = 'old';
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'income-hidden:old' ? '["column:1"]' : null });
  const view = render(<IncomeWorkspace />);
  await screen.findByText('35');
  expect(account.selections.get('old')).toEqual(['column:1']);
  expect(screen.queryByText('12')).toBeNull();
  account.id = 'other';
  view.rerender(<IncomeWorkspace />);
  expect(await screen.findByText('12')).toBeTruthy();
  account.selections.set('old', []);
  account.id = 'old';
  view.rerender(<IncomeWorkspace />);
  expect(await screen.findByText('12')).toBeTruthy();
  view.unmount();
  vi.unstubAllGlobals();
});

it('hiện lỗi lưu của máy chủ mà vẫn xem được bảng', async () => {
  account.id = 'error';
  account.error = 'Máy chủ từ chối lưu';
  const view = render(<IncomeWorkspace />);
  fireEvent.click(await screen.findByRole('button', {name: 'Hiển thị bảng'}));
  fireEvent.click(screen.getByRole('checkbox', {name: 'Tháng 2'}));
  expect((await screen.findByText(account.error)).textContent).toBe(account.error);
  expect(screen.getByText('35')).toBeTruthy();
  view.unmount();
  account.error = '';
});
