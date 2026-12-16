// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AiConfigView } from '../views/AiConfigView';

const mocks = vi.hoisted(() => ({ canConfigure: true, provider: vi.fn() }));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, can: () => mocks.canConfigure }),
}));

vi.mock('../../lib/api/aiConfigApi', () => ({ getAiChatProvider: mocks.provider }));

beforeEach(() => {
  mocks.canConfigure = true;
  mocks.provider.mockReset();
});
afterEach(cleanup);

it('hiện quyền Antigravity mà không có ô nhập khóa', async () => {
  mocks.provider.mockResolvedValue({ provider: 'antigravity', shared: true });
  render(<AiConfigView />);
  expect(await screen.findByText('Toàn hệ thống')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('hiện rõ khi tài khoản chưa được cấp quyền', async () => {
  mocks.provider.mockResolvedValue({ provider: 'disabled', shared: false });
  render(<AiConfigView />);
  expect(await screen.findByText('Tài khoản hiện tại chưa được cấp quyền')).toBeTruthy();
});

it('hiện lỗi máy chủ khi không tải được trạng thái', async () => {
  mocks.provider.mockRejectedValue(new Error('Không kết nối được máy chủ.'));
  render(<AiConfigView />);
  expect((await screen.findByRole('alert')).textContent).toBe('Không kết nối được máy chủ.');
});

it('chặn tài khoản thiếu quyền quản trị trước khi gọi máy chủ', () => {
  mocks.canConfigure = false;
  render(<AiConfigView />);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(mocks.provider).not.toHaveBeenCalled();
});
