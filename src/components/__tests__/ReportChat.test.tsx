// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RoomMessage } from '../../lib/reportChat';
import { ReportChat } from '../reports/ReportChat';

const api = vi.hoisted(() => ({ fetchRoomPage: vi.fn(), watchRoom: vi.fn(), sendRoomMessage: vi.fn(), reactRoomMessage: vi.fn() }));
vi.mock('idb-keyval', () => ({ get: async () => [], set: async () => undefined }));
const upload = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/roomFiles', () => ({ uploadRoomFile: upload }));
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

it('đổi bộ, gửi GIF riêng và giữ nháp cùng tệp đang chờ', async () => {
  class PreviewURL extends URL {
    static createObjectURL() { return 'blob:preview'; }
    static revokeObjectURL() {}
  }
  vi.stubGlobal('URL', PreviewURL);
  try {
    upload.mockResolvedValue(row(2));
    render(<ReportChat />);
    await screen.findByText('Tin 1');
    const field = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: 'nháp' } });
    fireEvent.paste(field, { clipboardData: { files: [new File(['abc'], 'a.txt')] } });
    fireEvent.click(screen.getByLabelText('Emoji và sticker'));
    fireEvent.click(screen.getByText('Sticker'));
    for (const name of ['a.gif', 'b.gif']) {
      fireEvent.change(screen.getByLabelText('Chọn ảnh sticker'), { target: { files: [new File(['GIF89a'], name, { type: 'image/gif' })] } });
      await screen.findByAltText(name);
    }
    fireEvent.click(screen.getByText('Bộ 1'));
    fireEvent.click(await screen.findByAltText('a.gif'));
    await screen.findByText('Tin 2');
    expect(upload).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sticker-a.gif', type: 'image/gif', size: 6 }), '', null);
    expect(field.value).toBe('nháp');
    expect(screen.getByText('a.txt')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Emoji và sticker'));
    fireEvent.click(screen.getByText('Gần đây'));
    expect(await screen.findByAltText('a.gif')).toBeTruthy();
  } finally { vi.unstubAllGlobals(); }
});

it('chèn emoji ở vùng chọn và lưu gần đây', async () => {
  render(<ReportChat />);
  await screen.findByText('Tin 1');
  const input = screen.getByLabelText('Tin nhắn') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: 'axb' } });
  input.setSelectionRange(1, 2);
  fireEvent.click(screen.getByLabelText('Emoji và sticker'));
  fireEvent.click(await screen.findByText('😊'));
  expect(input.value).toBe('a😊b');
  fireEvent.click(screen.getByLabelText('Emoji và sticker'));
  fireEvent.click(screen.getByText('Gần đây'));
  expect(screen.getByText('😊')).toBeTruthy();
});

it('hiển thị cảm xúc của mình sau khi lưu', async () => {
  api.reactRoomMessage.mockResolvedValue({ me: '👍' });
  render(<ReportChat />);
  fireEvent.click(await screen.findByLabelText('Thả cảm xúc'));
  fireEvent.click(screen.getByLabelText('Thích'));
  await waitFor(() => expect(screen.getByLabelText('Thích 1').getAttribute('aria-pressed')).toBe('true'));
  expect(api.reactRoomMessage).toHaveBeenCalledWith(1, '👍');
});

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
