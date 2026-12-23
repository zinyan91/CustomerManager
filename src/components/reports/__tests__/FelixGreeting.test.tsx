// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useFelixGreeting } from '../../../hooks/useFelixGreeting';
import { felixGreeting } from '../../../lib/felixGreeting';
import { AccountGreeting } from '../../AccountGreeting';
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

it('chào trực tiếp theo tên, không lặp nút trên header', () => {
  const { container, rerender } = render(<AccountGreeting greeting="Chào bạn" fullName="  Minh Anh  " />);
  expect(container.textContent).toBe('Chào Minh Anh!');
  expect(container.querySelector('img, svg, button')).toBeNull();
  rerender(<AccountGreeting greeting="Chào bạn" fullName=" " />);
  expect(container.textContent).toBe('Chào bạn!');
});

it('chỉ gửi câu hỏi khi chọn', () => {
  const send = vi.fn();
  render(<AiConversation messages={[]} isStreaming={false} streamingText="" onSelectPrompt={send} />);
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Khoản vay nào đến hạn hôm nay?'));
  expect(send).toHaveBeenCalledWith('Khoản vay nào đến hạn hôm nay?');
});
