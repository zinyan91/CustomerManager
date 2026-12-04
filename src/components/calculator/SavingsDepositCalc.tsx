import { useId } from 'react';
import { useSavingsDeposit } from '../../hooks/useSavingsDeposit';
import { TENOR_UNIT_LABELS, type TenorUnit } from '../../lib/stkPledge';
import { HEADING_SCREEN, RADIUS_CONTROL, RADIUS_PANEL, UI } from '../../lib/uiClasses';
import { fmtDate, fmtMoney, fmtNumber, fmtPercent } from '../../lib/utils';
import { DateInput } from '../DateInput';

export function SavingsDepositCalc({ compare }: { compare: boolean }) {
  const {
    amount, setAmount, start, setStart, tenor, setTenor, unit, setUnit,
    rateA, setRateA, rateB, setRateB, result,
    useVietbank, setUseVietbank, vietbankRates, selectedRate, setSelectedRateId, error, loading,
  } = useSavingsDeposit(compare);
  const dateId = useId();
  const input = `${UI.inputStyle} ${RADIUS_CONTROL} min-w-0 w-full border px-3 py-2 text-ink`;
  const label = `flex min-w-0 flex-col gap-1.5 ${UI.labelStyle}`;
  const banks = [useVietbank ? 'Vietbank' : 'Ngân hàng A', 'Ngân hàng B'];

  return (
    <section data-workspace-panel className="mt-3 space-y-4 border-t border-line bg-panel p-3 sm:p-4">
      <h2 className={HEADING_SCREEN}>{compare ? 'So sánh lãi tiết kiệm' : 'Tính lãi tiết kiệm'}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className={label}>
          Số tiền gửi (VNĐ)
          <input className={input} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} />
        </label>
        <div className={label}>
          <label htmlFor={dateId}>Ngày gửi</label>
          <DateInput id={dateId} className={input} value={start} onChange={setStart} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className={label}>
            Kỳ hạn
            <input className={input} type="number" min="1" step="1" value={tenor} onChange={e => setTenor(e.target.value)} />
          </label>
          <label className={label}>
            Đơn vị kỳ hạn
            <select className={input} value={unit} onChange={e => setUnit(e.target.value as TenorUnit)}>
              {Object.entries(TENOR_UNIT_LABELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        </div>
        <div className="space-y-2">
          {useVietbank ? (
            <label className={label}>
              Lãi suất Vietbank (%/năm)
              <select className={input} value={selectedRate?.id ?? ''} disabled={!vietbankRates.length}
                onChange={e => setSelectedRateId(e.target.value)}>
                <option value="" disabled>{loading ? 'Đang tải biểu lãi…' : 'Chọn mức lãi Vietbank'}</option>
                {vietbankRates.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.label} · {fmtPercent(option.rate / 100)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className={label}>
              {compare ? 'Lãi suất ngân hàng A (%/năm)' : 'Lãi suất (%/năm)'}
              <input className={input} inputMode="decimal" value={rateA} onChange={e => setRateA(e.target.value)} />
            </label>
          )}
          <label className="flex items-center gap-2 text-ink-muted">
            <input type="checkbox" className="accent-accent" checked={useVietbank}
              onChange={e => setUseVietbank(e.target.checked)} />
            Dùng biểu lãi Vietbank
          </label>
          {useVietbank && error && <p role="alert" className="text-neg">{error}</p>}
          {useVietbank && start && !loading && !error && !vietbankRates.length && (
            <p role="status" className="text-ink-muted">Chưa có mức lãi Vietbank cho ngày gửi và kỳ hạn này.</p>
          )}
        </div>
        {compare && (
          <label className={label}>
            Lãi suất ngân hàng B (%/năm)
            <input className={input} inputMode="decimal" value={rateB} onChange={e => setRateB(e.target.value)} />
          </label>
        )}
      </div>

      <div aria-live="polite">
        {result && (
          <div className="space-y-3">
            <dl className="flex flex-wrap gap-x-6 gap-y-2 border-y border-line py-3">
              <div className="flex gap-2"><dt className="text-ink-muted">Ngày đáo hạn</dt><dd>{fmtDate(result.maturity)}</dd></div>
              <div className="flex gap-2"><dt className="text-ink-muted">Số ngày tính lãi</dt><dd>{fmtNumber(result.days)}</dd></div>
            </dl>
            <div className={compare ? 'grid gap-3 md:grid-cols-2 xl:grid-cols-3' : 'grid gap-3 sm:max-w-md'}>
              {compare && (
                <div className={`${RADIUS_PANEL} min-w-0 border border-accent/40 bg-accent-soft p-3 shadow-md shadow-accent/15 md:col-span-2 xl:col-span-1`}>
                  <h3 className="font-semibold text-ink">Chênh lệch tiền lãi</h3>
                  <p className="mt-1 break-words text-lg font-bold tabular-nums text-accent">{fmtMoney(result.difference)}</p>
                  <p className="mt-1 text-ink-muted">{result.winner === null ? 'Hai ngân hàng trả lãi bằng nhau' : `${banks[result.winner]} trả lãi cao hơn`}</p>
                </div>
              )}
              {result.deposits.map(({ interest, total }, index) => (
                <div key={banks[index]} className={`${RADIUS_PANEL} min-w-0 border border-kpi-collateral/40 bg-panel p-3 shadow-md shadow-kpi-collateral/15`}>
                  {compare && <h3 className="mb-2 font-semibold text-ink">{banks[index]}</h3>}
                  <dl className="space-y-2 tabular-nums">
                    <div><dt className="text-ink-muted">Tổng lãi cả kỳ</dt><dd className="break-words text-lg font-bold text-ink">{fmtMoney(interest)}</dd></div>
                    <div><dt className="text-ink-muted">Tổng gốc và lãi</dt><dd className="break-words font-semibold text-ink">{fmtMoney(total)}</dd></div>
                  </dl>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
