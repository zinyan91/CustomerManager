import { useEffect, useState } from 'react';
import { fetchCurrencyHistory, fetchCurrencyRates } from '../lib/api/currencyRatesApi';
import {
  convertCurrency,
  HISTORY_RANGES,
  quoteDateForPair,
  subtractDaysIso,
  summarizeHistory,
  unitExchangeRate,
  type AllCurrencyCode,
  type CurrencyHistoryPoint,
  type CurrencyRates,
  type HistoryRangeId,
} from '../lib/currencyConversion';
import { parseDecimalNumber, todayIso } from '../lib/utils';

export function useCurrencyConversion() {
  const [date, setDate] = useState(todayIso);
  const [quickAmount, setQuickAmount] = useState('100');
  const [fromCurrency, setFromCurrency] = useState<AllCurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<AllCurrencyCode>('VND');
  const [historyRange, setHistoryRange] = useState<HistoryRangeId>('1M');

  const [snapshot, setSnapshot] = useState<{ date: string; rates: CurrencyRates; error?: string }>();
  const [attempt, setAttempt] = useState(0);

  const [historyState, setHistoryState] = useState<{
    key: string;
    points: CurrencyHistoryPoint[];
    error?: string;
  }>();
  const [historyAttempt, setHistoryAttempt] = useState(0);

  const dateError = !date ? 'Chọn ngày tỷ giá.' : date > todayIso() ? 'Ngày tỷ giá không được sau hôm nay.' : '';

  useEffect(() => {
    if (dateError) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    void fetchCurrencyRates(date, signal)
      .then((rates) => {
        if (!controller.signal.aborted) setSnapshot({ date, rates });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSnapshot({
            date,
            rates: {},
            error: signal.aborted
              ? 'Nguồn tỷ giá phản hồi quá chậm.'
              : error instanceof Error
                ? error.message
                : 'Không tải được tỷ giá.',
          });
        }
      });
    return () => controller.abort();
  }, [date, dateError, attempt]);

  const historyKey = `${fromCurrency}:${toCurrency}:${date}:${historyRange}:${historyAttempt}`;
  const isSameCurrency = fromCurrency === toCurrency;

  useEffect(() => {
    if (dateError || isSameCurrency) return;
    const days = HISTORY_RANGES.find((r) => r.id === historyRange)?.days ?? 30;
    const fromDate = subtractDaysIso(date, days);
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);

    void fetchCurrencyHistory(fromCurrency, toCurrency, fromDate, date, signal)
      .then((points) => {
        if (!controller.signal.aborted) setHistoryState({ key: historyKey, points });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setHistoryState({
            key: historyKey,
            points: [],
            error: signal.aborted
              ? 'Nguồn biểu đồ tỷ giá phản hồi quá chậm.'
              : error instanceof Error
                ? error.message
                : 'Không tải được lịch sử tỷ giá.',
          });
        }
      });
    return () => controller.abort();
  }, [date, dateError, fromCurrency, toCurrency, historyRange, historyKey, isSameCurrency]);

  const current = !dateError && snapshot?.date === date ? snapshot : undefined;
  const rates = current?.rates ?? {};
  const quickText = quickAmount.trim();
  const quickResult =
    current && /^\d[\d., ]*$/.test(quickText)
      ? convertCurrency(parseDecimalNumber(quickText), fromCurrency, toCurrency, rates)
      : null;

  const activeHistory = !dateError && !isSameCurrency && historyState?.key === historyKey ? historyState : undefined;
  const historyPoints = activeHistory?.points ?? [];

  return {
    date,
    setDate,
    rates,
    dateError,
    quickAmount,
    setQuickAmount,
    fromCurrency,
    setFromCurrency,
    toCurrency,
    setToCurrency,
    swapCurrencies: () => {
      setFromCurrency(toCurrency);
      setToCurrency(fromCurrency);
    },
    quickResult,
    quickUnitRate: current ? unitExchangeRate(fromCurrency, toCurrency, rates) : null,
    quickInverseRate: current ? unitExchangeRate(toCurrency, fromCurrency, rates) : null,
    quickQuoteDate: current ? quoteDateForPair(fromCurrency, toCurrency, rates) : null,
    error: current?.error,
    loading: !dateError && !current,
    empty: Boolean(current && !current.error && Object.keys(rates).length === 0),
    retry: () => {
      setSnapshot(undefined);
      setAttempt((value) => value + 1);
    },
    historyRange,
    setHistoryRange,
    historyPoints,
    historySummary: summarizeHistory(historyPoints),
    historyLoading: !dateError && !isSameCurrency && !activeHistory,
    historyError: activeHistory?.error,
    retryHistory: () => {
      setHistoryState(undefined);
      setHistoryAttempt((value) => value + 1);
    },
  };
}
