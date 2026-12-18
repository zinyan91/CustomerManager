export function dueBadgeClass(daysLeft: number, urgentWithinDays: number): string {
  if (daysLeft < 0) return 'bg-neg text-surface border border-neg font-bold';
  if (daysLeft <= urgentWithinDays) return 'bg-neg-soft text-neg border border-neg/30';
  return 'bg-warn-soft text-warn border border-warn/30';
}

export function dueBadgeText(daysLeft: number): string {
  return daysLeft < 0 ? `Quá hạn ${Math.abs(daysLeft)} ngày` : `Còn ${daysLeft} ngày`;
}
