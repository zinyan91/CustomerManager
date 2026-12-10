import type { LoanTrackingPeriod } from '../../types/loanTracking';

const reportDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function loanTrackingUploadDate(value: Date | string = new Date()): string {
  return reportDate.format(new Date(value));
}
export function loanTrackingPeriodOptions(periods: readonly LoanTrackingPeriod[]) {
  const counts = new Map<string, number>();
  const options = periods.map(item => {
    const day = loanTrackingUploadDate(item.uploadedAt);
    counts.set(day, (counts.get(day) ?? 0) + 1);
    return { value: item.period, day };
  });
  const display = (day: string) => day.split('-').reverse().join('/');
  return options.map(({ value, day }) => ({
    value, label: (counts.get(day) ?? 0) > 1 ? `${display(day)} (kỳ ${display(value)})` : display(day),
  }));
}
