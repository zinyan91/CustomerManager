// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useFelixGreeting } from '../../../hooks/useFelixGreeting';
import { felixGreeting } from '../../../lib/felixGreeting';
import { FelixGreeting } from '../FelixGreeting';
import { AiConversation } from '../../ai/AiConversation';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it.each([['05', 'sáng'], ['11', 'trưa'], ['13', 'chiều'], ['18', 'tối']])('chào lúc %s giờ', (hour, period) => {
  expect(felixGreeting(new Date(`2026-12-22T${hour}:00:00+07:00`)).greeting).toBe('Chào buổi ' + period);
});

it('đổi ngày theo giờ Việt Nam', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-22T16:59:59Z'));
  const { result } = renderHook(useFelixGreeting);
  expect(result.current.time).toBe('23:59');
  act(() => vi.advanceTimersByTime(1000));
  expect(result.current).toMatchObject({ time: '00:00', greeting: 'Chào bạn', date: expect.stringContaining('23/12/2026') });
});

it('mở Felix và chỉ gửi câu hỏi khi chọn', () => {
  const toggle = vi.fn();
  const send = vi.fn();
  render(<FelixGreeting greeting="Chào bạn" open={false} onToggle={toggle} />);
  expect(screen.queryByText(/nhắc việc/i)).toBeNull();
  fireEvent.click(screen.getByText('Hỏi Felix'));
  expect(toggle).toHaveBeenCalledOnce();
  render(<AiConversation messages={[]} isStreaming={false} streamingText="" onSelectPrompt={send} />);
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Khoản vay nào đến hạn hôm nay?'));
  expect(send).toHaveBeenCalledWith('Khoản vay nào đến hạn hôm nay?');
});
