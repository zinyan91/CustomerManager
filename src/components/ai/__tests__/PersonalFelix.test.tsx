// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PersonalFelix } from '../PersonalFelix';

vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'a' }, fullName: 'Minh Anh' }) }));
vi.mock('../../../context/ModulesContext', () => ({ useOptionalModules: () => ({ ready: true }) }));
vi.mock('../../../hooks/useFelixGreeting', () => ({ useFelixGreeting: () => ({ greeting: 'Chào buổi chiều' }) }));
afterEach(cleanup);

it('chào theo tên mà không kèm biểu tượng hay lời nhắc', () => {
  const { container } = render(<PersonalFelix />);
  expect(container.textContent).toBe('Chào buổi chiều, Minh Anh!');
  expect(container.querySelector('img, svg, button, a')).toBeNull();
});
