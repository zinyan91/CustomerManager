// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { IncomeWorkspace } from '../IncomeWorkspace';

vi.mock('../../../context/AuthContext', () => ({useAuth: () => ({user:{id:'a'}})}));
vi.mock('../../../lib/api/businessResultApi', () => ({
  fetchKqkdSheetAPI: async () => ({sheet:{incomeReports:[{
    day:'2026-11-30',code:'01',unit:'PGD',
    rows:[{label:'Chi khác',values:[0]},{label:'Chi khác',values:[-2]}],
  }]}}),
}));

it('ẩn riêng dòng trùng tên, giữ lựa chọn khi mở lại và cho hiện lại', async () => {
  const storage = new Map<string,string>();
  vi.stubGlobal('localStorage', {getItem: storage.get.bind(storage), setItem: storage.set.bind(storage)});
  const first = render(<IncomeWorkspace />);
  const open = async () => fireEvent.click(await screen.findByRole('button', { name: 'Hiển thị bảng' }));
  await open();
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getAllByRole('checkbox', { name: 'Chi khác' })[0]);
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByText('-2')).toBeTruthy();
  first.unmount();
  const next = render(<IncomeWorkspace />);
  await open();
  expect(screen.queryByText('0')).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Hiện tất cả dòng'}));
  expect(screen.getByText('0')).toBeTruthy();
  next.unmount();
  vi.unstubAllGlobals();
});
