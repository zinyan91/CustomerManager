// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  canConfigure: true,
  getStatus: vi.fn(),
  activate: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    role: h.canConfigure ? 'master_admin' : 'user_admin',
    can: (cap: string) => cap === 'ai.configure' && h.canConfigure,
  }),
}));

vi.mock('../../lib/api/aiConfigApi', () => ({
  getAiActivationStatus: h.getStatus,
  activateAiKey: h.activate,
}));

import { AiConfigView } from '../views/AiConfigView';

beforeEach(() => {
  h.canConfigure = true;
  h.getStatus.mockReset().mockResolvedValue({ activated: true });
  h.activate.mockReset().mockResolvedValue({ activated: true });
});

afterEach(cleanup);

describe('AiConfigView (kích hoạt khóa Gemini kiểu Office)', () => {
  it('đã kích hoạt: chỉ hiện Đã kích hoạt và nút Đổi khóa, không lộ khóa hay nút xem khóa', async () => {
    render(<AiConfigView />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Trợ lý AI');
    expect(await screen.findByText('Đã kích hoạt')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Đổi khóa' })).toBeTruthy();
    expect(screen.queryByLabelText('Khóa Gemini API')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Đổi khóa' }));
    const input = screen.getByLabelText('Khóa Gemini API') as HTMLInputElement;
    expect(input.type).toBe('password');
    expect(input.value).toBe('');

    fireEvent.change(input, { target: { value: 'AIzaSyNewSecretKeyValue123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt khóa mới' }));

    await waitFor(() => expect(screen.getByText('Đã kích hoạt khóa Gemini.')).toBeTruthy());
    expect(h.activate).toHaveBeenCalledWith('AIzaSyNewSecretKeyValue123456');
    expect(screen.getByText('Đã kích hoạt')).toBeTruthy();
    expect(screen.queryByLabelText('Khóa Gemini API')).toBeNull();
    expect(document.body.textContent).not.toContain('AIzaSyNewSecretKeyValue123456');
  });

  it('chưa kích hoạt: hiện ô nhập khóa trống để kích hoạt lần đầu', async () => {
    h.getStatus.mockResolvedValue({ activated: false });
    render(<AiConfigView />);

    const input = (await screen.findByLabelText('Khóa Gemini API')) as HTMLInputElement;
    expect(input.value).toBe('');
    expect(screen.queryByText('Đã kích hoạt')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hủy' })).toBeNull();

    fireEvent.change(input, { target: { value: 'AIzaSyFirstKeyValue123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt khóa' }));

    await waitFor(() => expect(screen.getByText('Đã kích hoạt khóa Gemini.')).toBeTruthy());
    expect(screen.getByText('Đã kích hoạt')).toBeTruthy();
  });

  it('lỗi nạp trạng thái: hiện nguyên thông báo lỗi và nút Thử lại, không giả làm chưa kích hoạt', async () => {
    h.getStatus.mockRejectedValue(new Error('Chưa triển khai Edge Function "gemini-proxy" trên Supabase.'));
    render(<AiConfigView />);

    expect((await screen.findByRole('alert')).textContent).toContain('gemini-proxy');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy();
    expect(screen.queryByLabelText('Khóa Gemini API')).toBeNull();
    expect(screen.queryByText('Đã kích hoạt')).toBeNull();
  });

  it('nhập khóa sai: hiện lỗi từ máy chủ và giữ nguyên ô nhập để sửa', async () => {
    h.getStatus.mockResolvedValue({ activated: false });
    h.activate.mockRejectedValue(new Error('Khóa Gemini không hợp lệ hoặc đã bị thu hồi.'));
    render(<AiConfigView />);

    const input = await screen.findByLabelText('Khóa Gemini API');
    fireEvent.change(input, { target: { value: 'invalid-key-12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt khóa' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Khóa Gemini không hợp lệ hoặc đã bị thu hồi.');
    expect((screen.getByLabelText('Khóa Gemini API') as HTMLInputElement).value).toBe('invalid-key-12345');
  });

  it('không phải Master Admin: chặn ngay và không gọi máy chủ', () => {
    h.canConfigure = false;
    render(<AiConfigView />);

    expect(screen.getByRole('alert').textContent).toBe('Chỉ Master Admin cấu hình được Trợ lý AI.');
    expect(h.getStatus).not.toHaveBeenCalled();
  });
});
