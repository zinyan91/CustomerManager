import { useId } from 'react';
import { useCurrencyConversion } from '../../hooks/useCurrencyConversion';
import { CURRENCY_CODES, FOREIGN_CURRENCIES } from '../../lib/currencyConversion';
import { BTN_SECONDARY, HEADING_SCREEN, RADIUS_CONTROL, UI } from '../../lib/uiClasses';
import { fmtDate, fmtDecimals, fmtMoney } from '../../lib/utils';
import { DateInput } from '../DateInput';

export function CurrencyConversionCalc() {
  const {
    date, setDate, amounts, setAmount, rates, loading, empty, error, dateError, retry, converted,
  } = useCurrencyConversion();
  const dateId = useId();
  const control = `${UI.inputStyle} ${RADIUS_CONTROL} w-full min-w-0 border px-3 py-2`;

  return (
    <section data-workspace-panel className="space-y-4 border-t border-line bg-panel p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className={HEADING_SCREEN}>Quy đổi ngoại tệ</h2>
        <div className="grid w-full max-w-52 gap-1.5">
          <label htmlFor={dateId} className={UI.labelStyle}>Ngày tỷ giá</label>
          <DateInput id={dateId} className={control} value={date} onChange={setDate} />
        </div>
      </div>
      {loading && <p role="status" className="text-ink-muted">Đang tải tỷ giá…</p>}
      {dateError && <p role="status" className="text-ink-muted">{dateError}</p>}
      {empty && <p role="status" className="text-ink-muted">Không có tỷ giá cho ngày đã chọn.</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-neg">{error}</p>
          <button type="button" className={`${BTN_SECONDARY} px-3 py-2`} onClick={retry}>Tải lại tỷ giá</button>
        </div>
      )}
      <div className="grid gap-2">
        <div aria-hidden="true" className="hidden grid-cols-4 gap-3 px-3 font-medium text-ink-muted sm:grid">
          <span>Đồng tiền</span>
          <span className="text-right">Số tiền</span>
          <span className="text-right">Quy đổi ra VNĐ</span>
          <span className="text-right">VNĐ / 1 đơn vị · Ngày công bố</span>
        </div>
        {CURRENCY_CODES.map(code => {
          const name = FOREIGN_CURRENCIES[code];
          const quote = rates[code];
          const amount = converted(code);
          return (
            <div key={code} className="grid min-w-0 grid-cols-2 items-center gap-x-3 gap-y-1 border-b border-line px-2 py-2 sm:grid-cols-4 sm:px-3">
              <label htmlFor={`${dateId}-${code}`} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-ink">{code}</span>
                <span className="text-ink-muted">{name}</span>
              </label>
              <input id={`${dateId}-${code}`} className={`${control} text-right tabular-nums`}
                inputMode="decimal" autoComplete="off"
                value={amounts[code] ?? ''}
                onChange={event => setAmount(code, event.target.value)} />
              <output htmlFor={`${dateId}-${code}`} className="col-span-2 break-words text-right font-semibold tabular-nums text-accent sm:col-span-1">
                {fmtMoney(amount)}
              </output>
              <span className="col-span-2 text-right tabular-nums text-ink-muted sm:col-span-1">
                {quote ? `${fmtDecimals(1 / quote.rate, 2)} VNĐ · ${fmtDate(quote.date)}`
                  : loading || error || dateError || empty ? '—' : 'Chưa có tỷ giá'}
              </span>
            </div>
          );
        })}
      </div>
      <a href="https://frankfurter.dev/" target="_blank" rel="noreferrer" className="inline-block text-ink-muted underline underline-offset-2">
        Tỷ giá tham chiếu Frankfurter
      </a>
    </section>
  );
}
