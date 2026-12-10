import { periodLabel } from '../debtReport/transitions';

export function disbursementPeriodLabel(iso: string, filename = ''): string {
  const [year, month, day] = iso.split('-');
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  const datedLn003 = /(?:^|_)LN003\s*_\d+_20\d{6}(?=_|\.)/i.test(filename);
  return Number(day) === lastDay && !datedLn003 ? periodLabel(iso) : `${day}/${month}/${year}`;
}
