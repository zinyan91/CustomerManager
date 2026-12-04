import { useEffect, useState } from 'react';
import { fetchCurrencyRates } from '../lib/api/currencyRatesApi';
import { convertToVnd, type CurrencyCode, type CurrencyRates } from '../lib/currencyConversion';
import { parseDecimalNumber, todayIso } from '../lib/utils';

export function useCurrencyConversion() {
  const [date, setDate] = useState(todayIso);
  const [amounts, setAmounts] = useState<Partial<Record<CurrencyCode, string>>>({});
  const [snapshot, setSnapshot] = useState<{ date: string; rates: CurrencyRates; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  const dateError = !date ? 'Chọn ngày tỷ giá.' : date > todayIso() ? 'Ngày tỷ giá không được sau hôm nay.' : '';

  useEffect(() => {
    if (dateError) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    void fetchCurrencyRates(date, signal).then(rates => {
      if (!controller.signal.aborted) setSnapshot({ date, rates });
    }).catch(error => {
      if (!controller.signal.aborted) setSnapshot({
        date,
        rates: {},
        error: signal.aborted ? 'Nguồn tỷ giá phản hồi quá chậm.'
          : error instanceof Error ? error.message : 'Không tải được tỷ giá.',
      });
    });
    return () => controller.abort();
  }, [date, dateError, attempt]);

  const current = !dateError && snapshot?.date === date ? snapshot : undefined;
  const rates = current?.rates ?? {};
  return {
    date, setDate, amounts, rates, dateError,
    setAmount: (code: CurrencyCode, text: string) => setAmounts(previous => ({ ...previous, [code]: text })),
    error: current?.error, loading: !dateError && !current,
    empty: Boolean(current && !current.error && Object.keys(rates).length === 0),
    retry: () => { setSnapshot(undefined); setAttempt(value => value + 1); },
    converted: (code: CurrencyCode) => {
      const text = amounts[code]?.trim() ?? '';
      return current && /^\d[\d., ]*$/.test(text)
        ? convertToVnd(parseDecimalNumber(text), code, rates) : null;
    },
  };
}
