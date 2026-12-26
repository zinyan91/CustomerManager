import { createContext, type RefObject } from 'react';
import type { DashboardTotals } from '../lib/ai/dashboardAnswer';

export type DashboardState = DashboardTotals | string | null;
export const DashboardTotalsContext = createContext<RefObject<DashboardState> | null>(null);
