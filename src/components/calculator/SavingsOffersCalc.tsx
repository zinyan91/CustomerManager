import { useId, useState } from 'react';
import { useSavingsOffers } from '../../hooks/useSavingsOffers';
import { depositTenorLabel } from '../../lib/depositTenorLabel';
import { BTN_SECONDARY, HEADING_SCREEN, RADIUS_CONTROL, TABLE_HEAD, UI } from '../../lib/uiClasses';
import { fmtDate, fmtMoney, fmtPercent } from '../../lib/utils';
import { DateInput } from '../DateInput';
import { SavingsDepositCalc } from './SavingsDepositCalc';

export function SavingsOffersCalc() {
  const [manual, setManual] = useState(false);
  if (!manual) return <SavingsOffersPanel onManual={() => setManual(true)} />;
  return (
    <>
      <div className="flex justify-end pt-3">
        <button type="button" className={`${BTN_SECONDARY} px-3 py-2`} onClick={() => setManual(false)}>
          Dùng biểu lãi Vietbank
        </button>
      </div>
      <SavingsDepositCalc compare={false} />
    </>
  );
}

function SavingsOffersPanel({ onManual }: { onManual: () => void }) {
  const {
    amountText, setAmountText, start, setStart, ready, loading, error,
    groups, documentNumber, existingText, setExistingText,
  } = useSavingsOffers();
  const dateId = useId();
  const input = `${UI.inputStyle} ${RADIUS_CONTROL} w-full min-w-0 border px-3 py-2 text-ink`;
  const label = `flex min-w-0 flex-col gap-1.5 ${UI.labelStyle}`;

  return (
    <section data-workspace-panel className="space-y-4 border-t border-line bg-panel p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={HEADING_SCREEN}>Tính lãi tiết kiệm Vietbank</h2>
        <button type="button" className={`${BTN_SECONDARY} px-3 py-2`} onClick={onManual}>
          Nhập lãi suất thủ công
        </button>
      </div>
      <div className="grid gap-3 sm:max-w-3xl sm:grid-cols-2 lg:grid-cols-3">
        <label className={label}>
          Số tiền gửi (VNĐ)
          <input className={input} inputMode="numeric" value={amountText} onChange={e => setAmountText(e.target.value)} />
        </label>
        <div className={label}>
          <label htmlFor={dateId}>Ngày gửi</label>
          <DateInput id={dateId} className={input} value={start} onChange={setStart} />
        </div>
        <label className={label}>
          Tiền gửi có kỳ hạn và CCTG hiện hữu của nhóm KH (VNĐ)
          <input className={input} inputMode="numeric" value={existingText} onChange={e => setExistingText(e.target.value)} />
        </label>
      </div>

      {loading && <p role="status" className="text-ink-muted">Đang tải biểu lãi Vietbank…</p>}
      {error && <p role="alert" className="text-neg">{error}</p>}
      {ready && groups.length === 0 && (
        <p role="status" className="text-ink-muted">Chưa có gói phù hợp với số tiền và ngày gửi đã chọn.</p>
      )}
      {ready && groups.map(({ channel, title, rows, bestRate }) => (
        <div key={title} className="overflow-x-auto border border-line" role="region" aria-label={title} tabIndex={0}>
          <table className="w-full min-w-[740px] text-left">
            <caption className="border-b border-line bg-surface px-3 py-2 text-left font-semibold text-ink">{title}</caption>
            <thead className={TABLE_HEAD}>
              <tr>
                <th scope="col" className="px-3 py-2">Kỳ hạn</th>
                {['Lãi suất (%/năm)', 'Tổng lãi', 'Tổng gốc và lãi'].map(text => (
                  <th scope="col" key={text} className="whitespace-nowrap px-3 py-2 text-right">{text}</th>
                ))}
                {['Trả lãi', 'Đáo hạn', 'Điều kiện áp dụng'].map(text => (
                  <th scope="col" key={text} className="px-3 py-2">{text}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(offer => (
                <tr key={offer.id} className={offer.rate === bestRate ? 'bg-pos-soft' : UI.tableRowHover}>
                  <th scope="row" className="whitespace-nowrap px-3 py-2 font-semibold">
                    {depositTenorLabel(offer.months, documentNumber, channel, offer.condition)}
                  </th>
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums ${offer.rate === bestRate ? 'text-pos' : 'text-ink'}`}>
                    {fmtPercent(offer.rate)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtMoney(offer.interest)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtMoney(offer.total)}</td>
                  <td className="px-3 py-2">
                    {offer.requiresCasa ? 'Lãnh lãi trước, phong tỏa đến đáo hạn' : offer.payout ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{fmtDate(offer.maturity)}</td>
                  <td className="min-w-40 px-3 py-2">{offer.condition || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
