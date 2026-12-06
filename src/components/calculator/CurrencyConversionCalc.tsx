import { useId, useMemo, useState } from 'react';
import { ArrowLeftRight, RefreshCw, Search } from 'lucide-react';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';
import {
  ALL_CURRENCIES,
  ALL_CURRENCY_CODES,
  CURRENCY_CODES,
  CURRENCY_SYMBOLS,
  FOREIGN_CURRENCIES,
  convertCurrency,
  tableAmountsFor,
  type AllCurrencyCode,
} from '../../lib/currencyConversion';
import { foldSearch } from '../../lib/textFold';
import { BTN_SECONDARY, HEADING_PANEL, HEADING_SCREEN, RADIUS_CONTROL, RADIUS_PANEL, UI } from '../../lib/uiClasses';
import { fmtDate, fmtDecimals, fmtMoney } from '../../lib/utils';
import { DateInput } from '../DateInput';
import { CurrencyFlag } from './CurrencyFlag';
import { CurrencyHistoryChart } from './CurrencyHistoryChart';

const QUICK_AMOUNTS = ['1', '10', '100', '1000', '10000'] as const;

function formatConvertedAmount(value: number | null, code: AllCurrencyCode): string {
  if (value === null) return '—';
  if (code === 'VND') return fmtMoney(value);
  const digits = value >= 100 ? 2 : value >= 1 ? 3 : 4;
  return `${fmtDecimals(value, digits)} ${code}`;
}

function formatUnitRate(value: number | null, code: AllCurrencyCode): string {
  if (value === null) return '—';
  if (code === 'VND') return `${fmtDecimals(value, 2)} VNĐ`;
  const digits = value >= 100 ? 2 : value >= 1 ? 4 : 6;
  return `${fmtDecimals(value, digits)} ${code}`;
}

function formatPresetAmount(amount: number, code: AllCurrencyCode): string {
  if (code === 'VND') return `${amount.toLocaleString('vi-VN')} VNĐ`;
  return `${amount.toLocaleString('vi-VN')} ${code}`;
}

export function CurrencyConversionCalc() {
  const {
    date, setDate, rates, loading, empty, error, dateError, retry,
    quickAmount, setQuickAmount, fromCurrency, setFromCurrency, toCurrency, setToCurrency, swapCurrencies,
    quickResult, quickUnitRate, quickInverseRate, quickQuoteDate,
    historyRange, setHistoryRange, historyPoints, historySummary, historyLoading, historyError, retryHistory,
  } = useCurrencyConversion();
  const [search, setSearch] = useState('');

  const dateId = useId();
  const quickAmountId = useId();
  const fromId = useId();
  const toId = useId();
  const searchId = useId();

  const control = `${UI.inputStyle} ${RADIUS_CONTROL} w-full min-w-0 border px-3 py-2`;
  const forwardAmounts = tableAmountsFor(fromCurrency);
  const reverseAmounts = tableAmountsFor(toCurrency);

  const filteredCurrencies = useMemo(() => {
    const q = foldSearch(search);
    if (!q) return CURRENCY_CODES;
    return CURRENCY_CODES.filter((code) => foldSearch(`${code} ${FOREIGN_CURRENCIES[code]}`).includes(q));
  }, [search]);

  return (
    <section data-workspace-panel className="space-y-4 border-t border-line bg-panel p-3 sm:p-5">
      {/* Đầu trang */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className={HEADING_SCREEN}>Quy đổi ngoại tệ</h2>
          <p className="text-[11px] text-ink-muted">
            Hỗ trợ {ALL_CURRENCY_CODES.length} đồng tiền · Tỷ giá tham chiếu Frankfurter
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div className="grid w-44 gap-1">
            <label htmlFor={dateId} className={UI.labelStyle}>Ngày tỷ giá</label>
            <DateInput id={dateId} className={control} value={date} onChange={setDate} />
          </div>
          <button
            type="button"
            onClick={() => {
              retry();
              retryHistory();
            }}
            disabled={loading}
            aria-label="Cập nhật tỷ giá"
            className={`${BTN_SECONDARY} h-[38px] px-3 inline-flex items-center gap-1.5 cursor-pointer`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Tải lại</span>
          </button>
        </div>
      </div>

      {loading && <p role="status" className="text-ink-muted">Đang tải tỷ giá…</p>}
      {dateError && <p role="status" className="text-ink-muted">{dateError}</p>}
      {empty && <p role="status" className="text-ink-muted">Không có tỷ giá cho ngày đã chọn.</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--r-control)] border border-neg/30 bg-neg-soft/40 px-3 py-2">
          <p role="alert" className="text-neg font-medium">{error}</p>
          <button type="button" className={`${BTN_SECONDARY} px-3 py-1.5 cursor-pointer`} onClick={retry}>
            Tải lại tỷ giá
          </button>
        </div>
      )}

      {/* Khối 1: Bộ quy đổi hai chiều kiểu exchange-rates.org */}
      <div className={`${RADIUS_PANEL} border border-line bg-surface/65 p-4 space-y-4`}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.2fr_1fr_auto_1fr] md:items-end">
          <div className="grid gap-1.5">
            <label htmlFor={quickAmountId} className={UI.labelStyle}>Số tiền</label>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3 font-semibold text-ink-muted">
                {CURRENCY_SYMBOLS[fromCurrency]}
              </span>
              <input
                id={quickAmountId}
                aria-label="Số tiền quy đổi"
                className={`${control} pl-10 text-right text-sm font-semibold tabular-nums`}
                inputMode="decimal"
                autoComplete="off"
                value={quickAmount}
                onChange={(event) => setQuickAmount(event.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={fromId} className={UI.labelStyle}>Từ đồng tiền</label>
            <div className={`${UI.inputStyle} ${RADIUS_CONTROL} flex items-center gap-2 border px-2.5 py-2`}>
              <CurrencyFlag code={fromCurrency} />
              <select
                id={fromId}
                aria-label="Từ đồng tiền"
                value={fromCurrency}
                onChange={(event) => setFromCurrency(event.target.value as AllCurrencyCode)}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-ink focus:outline-hidden cursor-pointer"
              >
                {ALL_CURRENCY_CODES.map((code) => (
                  <option key={code} value={code} className="bg-panel text-ink">
                    {code} — {ALL_CURRENCIES[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-center md:pb-0.5">
            <button
              type="button"
              onClick={swapCurrencies}
              aria-label="Đảo chiều quy đổi"
              className={`${BTN_SECONDARY} h-[38px] w-[38px] inline-flex items-center justify-center cursor-pointer`}
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={toId} className={UI.labelStyle}>Sang đồng tiền</label>
            <div className={`${UI.inputStyle} ${RADIUS_CONTROL} flex items-center gap-2 border px-2.5 py-2`}>
              <CurrencyFlag code={toCurrency} />
              <select
                id={toId}
                aria-label="Sang đồng tiền"
                value={toCurrency}
                onChange={(event) => setToCurrency(event.target.value as AllCurrencyCode)}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-ink focus:outline-hidden cursor-pointer"
              >
                {ALL_CURRENCY_CODES.map((code) => (
                  <option key={code} value={code} className="bg-panel text-ink">
                    {code} — {ALL_CURRENCIES[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Mức nhập nhanh */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-ink-muted mr-1">Mức nhanh:</span>
          {QUICK_AMOUNTS.map((preset) => {
            const active = quickAmount.trim() === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setQuickAmount(preset)}
                className={`px-2.5 py-1 rounded-[var(--r-control)] text-[11px] font-medium tabular-nums border transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent text-accent-ink border-accent'
                    : 'bg-panel border-line text-ink-muted hover:text-ink hover:border-accent/50'
                }`}
              >
                {Number(preset).toLocaleString('vi-VN')}
              </button>
            );
          })}
        </div>

        {/* Kết quả nổi bật */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-line pt-3">
          <div className="space-y-0.5">
            <div className="text-xs text-ink-muted tabular-nums">
              {quickAmount.trim() || '0'} {fromCurrency} ({ALL_CURRENCIES[fromCurrency]}) =
            </div>
            <output
              htmlFor={`${quickAmountId} ${fromId} ${toId}`}
              className="block text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-accent"
            >
              {formatConvertedAmount(quickResult, toCurrency)}
            </output>
          </div>
          <div className="space-y-0.5 text-left sm:text-right text-[11px] text-ink-muted tabular-nums">
            <div>
              1 {fromCurrency} = <span className="font-semibold text-ink">{formatUnitRate(quickUnitRate, toCurrency)}</span>
            </div>
            <div>
              1 {toCurrency} = <span className="font-semibold text-ink">{formatUnitRate(quickInverseRate, fromCurrency)}</span>
              {quickQuoteDate && <span className="ml-2">· Công bố {fmtDate(quickQuoteDate)}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Khối 2: Biểu đồ biến động tỷ giá */}
      <CurrencyHistoryChart
        fromCurrency={fromCurrency}
        toCurrency={toCurrency}
        range={historyRange}
        onChangeRange={setHistoryRange}
        points={historyPoints}
        summary={historySummary}
        loading={historyLoading}
        error={historyError}
        onRetry={retryHistory}
      />

      {/* Khối 3: Hai bảng quy đổi nhanh đối xứng giống exchange-rates.org */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={`${RADIUS_PANEL} border border-line bg-panel overflow-hidden`}>
          <div className="flex items-center gap-2 px-3 py-2.5 bg-surface/70 border-b border-line">
            <CurrencyFlag code={fromCurrency} />
            <h3 className={HEADING_PANEL}>Quy đổi {fromCurrency} sang {toCurrency}</h3>
          </div>
          <div className="divide-y divide-line">
            {forwardAmounts.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setQuickAmount(String(amt))}
                className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-accent-soft/35 transition-colors cursor-pointer tabular-nums"
              >
                <span className="font-medium text-ink">{formatPresetAmount(amt, fromCurrency)}</span>
                <span className="font-semibold text-accent">
                  {formatConvertedAmount(convertCurrency(amt, fromCurrency, toCurrency, rates), toCurrency)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className={`${RADIUS_PANEL} border border-line bg-panel overflow-hidden`}>
          <div className="flex items-center gap-2 px-3 py-2.5 bg-surface/70 border-b border-line">
            <CurrencyFlag code={toCurrency} />
            <h3 className={HEADING_PANEL}>Quy đổi {toCurrency} sang {fromCurrency}</h3>
          </div>
          <div className="divide-y divide-line">
            {reverseAmounts.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  const prevFrom = fromCurrency;
                  setFromCurrency(toCurrency);
                  setToCurrency(prevFrom);
                  setQuickAmount(String(amt));
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-accent-soft/35 transition-colors cursor-pointer tabular-nums"
              >
                <span className="font-medium text-ink">{formatPresetAmount(amt, toCurrency)}</span>
                <span className="font-semibold text-accent">
                  {formatConvertedAmount(convertCurrency(amt, toCurrency, fromCurrency, rates), fromCurrency)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Khối 4: Bảng tỷ giá tham chiếu 35 ngoại tệ (chỉ đọc, bấm để chọn nhanh) */}
      <div className={`${RADIUS_PANEL} border border-line bg-panel overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-surface/70 border-b border-line">
          <h3 className={HEADING_PANEL}>Bảng tỷ giá {CURRENCY_CODES.length} ngoại tệ quy đổi sang VNĐ</h3>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-faint" aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              aria-label="Tìm đồng tiền"
              placeholder="Tìm mã hoặc tên tiền..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`${UI.inputStyle} ${RADIUS_CONTROL} w-full border pl-8 pr-2.5 py-1.5 text-xs`}
            />
          </div>
        </div>

        <div className="divide-y divide-line">
          <div
            aria-hidden="true"
            className="hidden grid-cols-[1.4fr_1fr_0.9fr] gap-3 bg-panel-muted/60 px-3 py-2 text-[11px] font-semibold text-ink-muted sm:grid"
          >
            <span>Đồng tiền</span>
            <span className="text-right">1 đơn vị → VNĐ</span>
            <span className="text-right">Ngày công bố</span>
          </div>

          {filteredCurrencies.length === 0 ? (
            <p className="px-3 py-6 text-center text-ink-muted">Không tìm thấy đồng tiền khớp &ldquo;{search}&rdquo;.</p>
          ) : (
            filteredCurrencies.map((code) => {
              const name = FOREIGN_CURRENCIES[code];
              const quote = rates[code];
              const isSelected = fromCurrency === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setFromCurrency(code)}
                  className={`w-full grid grid-cols-[1.3fr_1fr] items-center gap-x-3 gap-y-1 px-3 py-2 text-left transition-colors cursor-pointer sm:grid-cols-[1.4fr_1fr_0.9fr] ${
                    isSelected ? 'bg-accent-soft/55' : 'hover:bg-accent-soft/30'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <CurrencyFlag code={code} />
                    <span className="min-w-0">
                      <span className="font-semibold text-ink">{code}</span>
                      <span className="ml-2 text-[11px] text-ink-muted">{name}</span>
                    </span>
                  </span>

                  <span className="text-right font-semibold tabular-nums text-accent">
                    {quote ? `${fmtDecimals(1 / quote.rate, 2)} VNĐ` : '—'}
                  </span>

                  <span className="col-span-2 text-right text-[11px] tabular-nums text-ink-muted sm:col-span-1">
                    {quote ? fmtDate(quote.date) : loading || error || dateError || empty ? '—' : 'Chưa có tỷ giá'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <a
        href="https://frankfurter.dev/"
        target="_blank"
        rel="noreferrer"
        className="inline-block text-[11px] text-ink-muted underline underline-offset-2"
      >
        Tỷ giá tham chiếu Frankfurter
      </a>
    </section>
  );
}
