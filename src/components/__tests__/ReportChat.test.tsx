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

it('vuốt ngang để trả lời, cuộn dọc không mở trả lời và thu hồi đóng bản trích', async () => {
  render(<ReportChat />);
  const bubble = await screen.findByText('Tin 1');
  const swipe = (clientX: number, clientY: number) => {
    fireEvent.touchStart(bubble, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchEnd(bubble, { changedTouches: [{ clientX, clientY }] });
  };
  swipe(95, 180);
  expect(screen.queryByLabelText('Hủy trả lời')).toBeNull();
  swipe(95, 14);
  expect(screen.getByLabelText('Hủy trả lời')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('textbox'));
  act(() => api.watchRoom.mock.calls[0][2]({ ...row(1), body: 'Tin nhắn đã được thu hồi', recalled_at: '2026-12-16' }));
  expect(screen.queryByLabelText('Hủy trả lời')).toBeNull();
  expect(screen.queryByText('Tin 1')).toBeNull();
});

it('dán tệp rồi bỏ tệp, chặn tệp quá lớn', async () => {
  render(<ReportChat />);
  await screen.findByText('Tin 1');
  const input = screen.getByRole('textbox');
  fireEvent.paste(input, { clipboardData: { files: [new File(['abc'], 'a.txt')] } });
  fireEvent.click(screen.getByLabelText('Bỏ a.txt'));
  expect(screen.queryByText('a.txt')).toBeNull();
  fireEvent.paste(input, { clipboardData: { files: [{ size: 26214401 }] } });
  expect(screen.getByRole('alert').textContent).toMatch(/25 MB/);
});

it('Ctrl+C sao chép tin đang chọn và Ctrl+V ngoài ô nhập đưa văn bản vào bản nháp', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  try {
    render(<ReportChat />);
    const bubble = await screen.findByText('Tin 1');
    fireEvent.keyDown(bubble, { key: 'c', ctrlKey: true });
    expect(writeText).toHaveBeenCalledWith('Tin 1');
    fireEvent.paste(document, { clipboardData: { files: [], getData: () => 'Dán thử' } });
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Dán thử');
  } finally {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});
