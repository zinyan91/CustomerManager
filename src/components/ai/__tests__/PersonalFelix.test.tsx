// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PersonalFelix } from '../PersonalFelix';

vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'a' }, fullName: 'Minh Anh' }) }));
vi.mock('../../../context/ModulesContext', () => ({ useOptionalModules: () => ({ ready: true }) }));
vi.mock('../../../hooks/useFelixGreeting', () => ({ useFelixGreeting: () => ({ greeting: 'Chào buổi chiều' }) }));
afterEach(cleanup);

it.each([true, false])('chỉ chào theo tên, không liệt kê việc (dashboard=%s)', dashboard => {
  render(<PersonalFelix dashboard={dashboard} />);
  expect(screen.getByText('Chào buổi chiều, Minh Anh!')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText(/nhắc việc|việc của bạn|quá hạn/i)).toBeNull();
});
