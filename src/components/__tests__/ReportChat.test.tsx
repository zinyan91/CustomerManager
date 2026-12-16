// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RoomMessage } from '../../lib/reportChat';
import { ReportChat } from '../reports/ReportChat';

const api = vi.hoisted(() => ({ fetchRoomPage: vi.fn(), watchRoom: vi.fn(), sendRoomMessage: vi.fn() }));
vi.mock('../../lib/api/reportChat', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
const row = (id: number): RoomMessage => ({
  id, body: 'Tin ' + id, sender_id: 'other', sender_name: 'An', sender_role: 'user_admin',
  reply_to: null, reply_name: null, reply_text: null, created_at: '2026-12-16T02:00:00Z',
});
const stop = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  api.fetchRoomPage.mockResolvedValue([row(1)]);
  api.watchRoom.mockReturnValue(stop);
});
afterEach(cleanup);

it('nhận tin trực tiếp, phản hồi một lần và dừng theo dõi khi đóng', async () => {
  const { unmount } = render(<ReportChat />);
  await screen.findByText('Tin 1');
  fireEvent.click(screen.getByRole('button', { name: 'Trả lời An' }));
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: '  Tin 2 ' } });
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
  expect(api.sendRoomMessage).not.toHaveBeenCalled();
  const sent = { ...row(2), sender_id: 'me', reply_to: 1, reply_name: 'An', reply_text: 'Tin 1' };
  api.sendRoomMessage.mockResolvedValue(sent);
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(input.value).toBe(''));
  expect(api.sendRoomMessage).toHaveBeenCalledWith('Tin 2', 1);
  act(() => {
    api.watchRoom.mock.calls[0][0](sent);
    api.watchRoom.mock.calls[0][0](row(3));
  });
  expect(screen.getAllByText('Tin 2')).toHaveLength(1);
  expect(screen.getByText('Tin 3')).toBeTruthy();
  expect(document.querySelector('blockquote')?.textContent).toContain('Tin 1');
  unmount();
  expect(stop).toHaveBeenCalled();
});

it('phân trang theo mã tin cũ nhất, giữ nội dung khi gửi lỗi', async () => {
  api.fetchRoomPage.mockResolvedValueOnce(Array.from({ length: 50 }, (_, i) => row(51 - i)));
  api.sendRoomMessage.mockRejectedValue(new Error('Không gửi được'));
  render(<ReportChat />);
  fireEvent.click(await screen.findByText('Xem tin nhắn trước'));
  await screen.findByText('Tin 1');
  expect(api.fetchRoomPage).toHaveBeenLastCalledWith(2);
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: 'Xin chào' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Không gửi được');
  expect(input.value).toBe('Xin chào');
});
