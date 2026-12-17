import { ArrowLeftRight, BriefcaseBusiness, CalendarClock, ChartNoAxesCombined, ChartPie, Percent, WalletCards, type LucideIcon } from 'lucide-react';
import type { ReportTab } from '../../lib/reportTabs';

export const reportIcons: Record<ReportTab, LucideIcon> = {
  kqkd: ChartNoAxesCombined,
  'thu-chi': WalletCards,
  debt: ChartPie,
  portfolio: BriefcaseBusiness,
  disbursement: ArrowLeftRight,
  'loan-tracking': Percent,
  alerts: CalendarClock,
};
