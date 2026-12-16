// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { ChatBell } from '../reports/ChatBell';
import { useNewRoomMessages } from '../../hooks/useNewRoomMessages';

const watch = vi.hoisted(() => vi.fn());
vi.mock('../../lib/api/reportChat', () => ({ watchRoom: watch }));

function Fixture() {
  const { pathname } = useLocation();
  const count = useNewRoomMessages(pathname === '/chat' ? undefined : 'me');
  return <ChatBell unread={count} onOpen={() => {}} />;
}

afterEach(cleanup);
it('đếm tin mới một lần, bỏ tin đã thu hồi và đặt lại khi vào phòng', () => {
  const stop = vi.fn();
  watch.mockReturnValue(stop);
  render(<MemoryRouter><Fixture /></MemoryRouter>);
  const [insert, , update] = watch.mock.calls[0];
  act(() => {
    insert({ id: 1, sender_id: 'me' });
    insert({ id: 2, sender_id: 'other' });
    insert({ id: 2, sender_id: 'other' });
    insert({ id: 3, sender_id: 'other' });
  });
  expect(screen.getByText('2')).toBeTruthy();
  act(() => update({ id: 2, recalled_at: '2026-12-16' }));
  fireEvent.click(screen.getByRole('link', { name: 'Thông báo chat, 1 tin nhắn mới' }));
  expect(stop).toHaveBeenCalledOnce();
  expect(screen.getByRole('link', { name: 'Thông báo chat' }).textContent).toBe('');
});
