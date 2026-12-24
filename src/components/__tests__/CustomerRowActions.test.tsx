// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CustomerRowActions } from '../customers/CustomerRowActions';

it('giữ Chuyển giao trên dòng và gom các thao tác còn lại vào menu', async () => {
  const user = userEvent.setup();
  const transfer = vi.fn();
  const profile = vi.fn();
  render(<CustomerRowActions name="Khách A" mainLabel="Xem tiền gửi" onMain={vi.fn()}
    onTransfer={transfer} onProfile={profile} onArchive={vi.fn()} archived={false} archiving={false} canEdit />);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Chuyển giao' }));
  expect(transfer).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('button', { name: 'Thao tác khác với Khách A' }));
  expect(await screen.findByRole('button', { name: 'Xem tiền gửi' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Lưu trữ hồ sơ' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Sửa hồ sơ' }));
  expect(profile).toHaveBeenCalledTimes(1);
  expect(transfer).toHaveBeenCalledTimes(1);
});
