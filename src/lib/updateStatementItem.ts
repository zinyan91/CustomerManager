import type { FinancialLineItem } from '../types/corporateFinancial';

export function updateStatementItem(items: FinancialLineItem[], id: string,
  field: 'currentPeriod' | 'previousPeriod', value: number): FinancialLineItem[] {
  return items.map(item => item.id === id ? { ...item, [field]: value } : item);
}
