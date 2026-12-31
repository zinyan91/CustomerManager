// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CustomerRowActions } from '../customers/CustomerRowActions';

it('giữ nút Sửa trên dòng và mở tiền gửi từ menu không có Chuyển giao', async () => {
  const user = userEvent.setup();
  const viewDeposit = vi.fn();
  const profile = vi.fn();
  render(<CustomerRowActions name="Khách A" mainLabel="Sửa" onMain={profile}
    onViewDeposit={viewDeposit} onArchive={vi.fn()} archived={false} archiving={false} canEdit />);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Chuyển giao' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Sửa' }));
  expect(viewDeposit).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Thao tác khác với Khách A' }));
  expect(await screen.findByRole('button', { name: 'Xem tiền gửi' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Lưu trữ hồ sơ' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Chuyển giao' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Xem tiền gửi' }));
  expect(profile).toHaveBeenCalledTimes(1);
  expect(viewDeposit).toHaveBeenCalledTimes(1);
});
