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
  fireEvent.click((await screen.findAllByRole('button', {name:'Ẩn Chi khác'}))[0]);
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByText('-2')).toBeTruthy();
  first.unmount();
  const next = render(<IncomeWorkspace />);
  fireEvent.click(await screen.findByRole('checkbox'));
  fireEvent.click(screen.getByRole('button',{name:'Hiện Chi khác'}));
  expect(screen.getByText('0')).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
  next.unmount();
  vi.unstubAllGlobals();
});
