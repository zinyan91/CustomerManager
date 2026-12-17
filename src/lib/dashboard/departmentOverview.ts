import type { DepartmentOfficerDebt } from './departmentMetrics';
import type { DisbursementHighlight } from './leaderReports';

export function yearProgress(iso: string) {
  const year = Number(iso.slice(0, 4));
  const start = Date.UTC(year, 0, 1);
  return (Date.parse(iso) + 86400000 - start) / (Date.UTC(year + 1, 0, 1) - start) * 100;
}

export function rankedDebt(data: DepartmentOfficerDebt) {
  const rows = [...data.rows].sort((a, b) => b.total - a.total);
  const maximum = rows[0]?.total ?? 0;
  return rows.map(row => ({ ...row, width: maximum > 0 ? Math.max(0, row.total / maximum * 100) : 0 }));
}

export function alertCounts(rows?: readonly { daysLeft: number }[]) {
  if (!rows) return null;
  const overdue = rows.filter(r => r.daysLeft < 0).length;
  return { overdue, upcoming: rows.length - overdue };
}

export function loanFlows({ totals }: DisbursementHighlight) {
  return [
    { label: 'Giải ngân', amount: totals.disbursed },
    { label: 'Thu nợ', amount: totals.collected },
    { label: 'Tăng trưởng ròng', amount: totals.closingBalance - totals.openingBalance },
  ];
}

export function billions(amount: number) {
  return (amount / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' tỷ';
}
