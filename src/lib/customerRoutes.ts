import type { ScreenId } from './navigation';
import { ROUTE_OF } from './routes';

export const CUSTOMER_SCOPED_SCREENS = [
  'credit-contracts', 'loans', 'collaterals', 'mortgage-contracts', 'savings-pledge', 'credit-cards', 'post-loan',
] as const;

export type CustomerScopedScreen = typeof CUSTOMER_SCOPED_SCREENS[number];

export interface ParsedCustomerPath {
  customerId: number;
  screen: CustomerScopedScreen | 'profile';
  kunnId: number | null;
}

const SCREEN_OF_SEGMENT = new Map<string, CustomerScopedScreen>(
  CUSTOMER_SCOPED_SCREENS.map(s => [ROUTE_OF[s].slice(1), s])
);

export function isCustomerScopedScreen(id: ScreenId): id is CustomerScopedScreen {
  return (CUSTOMER_SCOPED_SCREENS as readonly string[]).includes(id);
}

export function parseNumericId(raw?: string | null): number | null {
  return raw && /^\d+$/.test(raw) ? Number(raw) : null;
}

export function customerPath(screen: CustomerScopedScreen, customerId: number): string {
  return `/customers/${customerId}${ROUTE_OF[screen]}`;
}

export function customerProfilePath(customerId: number): string {
  return `/customers/${customerId}/profile`;
}

export function kunnSchedulePath(customerId: number, kunnId: number): string {
  return `${customerPath('loans', customerId)}/${kunnId}/schedule`;
}

export function loanSchedulePath(customerId: number | null): string {
  return `${screenPathFor('loans', customerId)}?tab=schedule`;
}

export function screenPathFor(screen: ScreenId, customerId: number | null): string {
  if (customerId !== null && isCustomerScopedScreen(screen)) {
    return customerPath(screen, customerId);
  }
  return ROUTE_OF[screen];
}

export function parseCustomerPath(pathname: string): ParsedCustomerPath | null {
  if (!pathname) return null;
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length < 3 || parts[0] !== 'customers') return null;

  const customerId = parseNumericId(parts[1]);
  if (customerId === null) return null;

  if (parts[2] === 'profile') {
    return parts.length === 3 ? { customerId, screen: 'profile', kunnId: null } : null;
  }

  const screen = SCREEN_OF_SEGMENT.get(parts[2]);
  if (!screen) return null;

  if (parts.length === 3) return { customerId, screen, kunnId: null };

  const kunnId = parts.length === 5 ? parseNumericId(parts[3]) : null;
  if (screen === 'loans' && parts.length === 5 && parts[4] === 'schedule' && kunnId !== null) {
    return { customerId, screen, kunnId };
  }

  return null;
}

export function customerScreenOfPath(pathname: string): ScreenId | null {
  if (!pathname) return null;
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts[0] === 'loans' && parts.length === 3 && parts[2] === 'schedule') {
    return 'loans';
  }
  if (parts[0] !== 'customers' || parts.length < 3) return null;

  if (parts[2] === 'profile') {
    return parts.length === 3 ? 'customers' : null;
  }

  const screen = SCREEN_OF_SEGMENT.get(parts[2]);
  if (!screen) return null;
  if (parts.length === 3) return screen;
  if (screen === 'loans' && parts.length === 5 && parts[4] === 'schedule') return 'loans';
  return null;
}
