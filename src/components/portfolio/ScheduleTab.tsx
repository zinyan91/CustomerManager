import React, { useState, useEffect } from 'react';
import { CheckCircle2, Zap } from 'lucide-react';
import type { LoanContract, RepaymentSchedule } from '../../types';
import { fmtDate, fmtMoney, fmtNumber, fmtRate } from '../../lib/utils';
import { getEffectiveActiveRate } from '../../lib/rateResolution';
import { isScheduleFullySettled, isBulletPrincipal, kunnPrincipal, computeOutstandingBalance } from '../../lib/loanMath';
import { periodObligation, sumDueParts, sumObligations } from '../../lib/scheduleView';
import { PeriodDetailCard } from './PeriodDetailCard';
import { useLang } from '../../context/LanguageContext';
import { PANEL, SECTION_LABEL, TABLE_CELL } from '../../lib/uiClasses';

import { useCurrentDate } from '../../hooks/useCurrentDate';
import { quickCollectionPlan, type CollectionDelays } from '../../lib/paymentCollection';
import { PeriodCollectionDialog } from './PeriodCollectionDialog';

type Density = 'cozy' | 'compact';

interface ScheduleTabProps {
  selectedContract: LoanContract | null;
  schedules: RepaymentSchedule[];
  openPaymentModal: (s: RepaymentSchedule) => void;
  onQuickSettleAll?: (delayDays: number) => void;
  onCollectPeriods?: (contractId: number, delays: CollectionDelays) => Promise<void>;
  onOpenEarlySettlement?: () => void;
  loading?: boolean;
  error?: string | null;
}

const DENSITY_KEY = 'schedule_density';

const num = (v: number) => (v > 0 ? fmtNumber(v) : '–');

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  selectedContract, schedules, openPaymentModal, onQuickSettleAll, onCollectPeriods, onOpenEarlySettlement, loading = false, error,
}) => {
  const { t } = useLang();
  const today = useCurrentDate();
  const [quickDelay, setQuickDelay] = useState(0);
  const canQuickCollect = Boolean(selectedContract && quickCollectionPlan(schedules, selectedContract, quickDelay, today).length);
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(null);
  const [density, setDensity] = useState<Density>(
    () => (localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'cozy')
  );

  useEffect(() => {
    localStorage.setItem(DENSITY_KEY, density);
  }, [density]);

  useEffect(() => {
    if (schedules && schedules.length > 0) {
      const overdueOrUnpaid = schedules.find(s => !isScheduleFullySettled(s)) || schedules[0];
      setSelectedScheduleId(overdueOrUnpaid.Id);
    } else {
      setSelectedScheduleId(null);
    }
  }, [selectedContract?.Id, schedules]);

  const rows = schedules.map(s => ({ s, o: periodObligation(s, selectedContract, today) }));
  const grandTotal = sumObligations(rows.map(r => r.o));
  const grandParts = sumDueParts(rows.map(r => r.o));
  const selectedScheduleObj = schedules.find(s => s.Id === selectedScheduleId) || null;
  const settledCount = rows.filter(r => r.o.isSettled).length;

  const isContractSettled = selectedContract ? Boolean(selectedContract.IsSettled) : false;
  const outstandingBal = selectedContract ? computeOutstandingBalance(schedules, selectedContract) : 0;
  const canEarlySettle = Boolean(selectedContract && !isContractSettled && outstandingBal > 0);

  const cell = `${TABLE_CELL} whitespace-nowrap`;
  const headCell = 'px-[var(--row-px)] py-2.5 bg-panel-muted text-ink-muted text-[11px] font-semibold whitespace-nowrap';

  return (
    <div className="space-y-3" data-density={density}>
      <div data-workspace-panel className={`${PANEL} p-4 sm:p-5`}>
        <div className={`${SECTION_LABEL} mb-1.5`}>
          {t('schedule.kunn')}
        </div>
        {selectedContract && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-ink">{selectedContract.ContractNumber}</span>
            {isContractSettled && (
              <span className="px-1.5 py-0.5 rounded-md border border-line text-[10px] font-semibold text-ink-muted">
                {t('schedule.settledBadge')}
              </span>
            )}
          </div>
        )}

        {selectedContract && (
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-3 mt-4 pt-4 border-t border-line">
            {[
              { k: t('schedule.loanAmount'), v: fmtMoney(kunnPrincipal(selectedContract)), mono: true, tone: 'text-ink' },
              { k: t('schedule.currentBalance'), v: fmtMoney(outstandingBal), mono: true, tone: outstandingBal > 0 ? 'text-warn' : 'text-pos' },
              { k: t('schedule.activeRate'), v: fmtRate(getEffectiveActiveRate(selectedContract)), mono: true, tone: 'text-accent' },
              { k: t('schedule.tenor'), v: selectedContract.KunnTenor || `${selectedContract.LoanTenorMonths || 12} ${t('schedule.months')}`, mono: false, tone: 'text-ink' },
              { k: t('schedule.principalMethod'), v: selectedContract.PrincipalRepaymentMethod || t('schedule.defaultMethod'), mono: false, tone: 'text-ink' },
              { k: t('schedule.disbursementDate'), v: fmtDate(selectedContract.DisbursementDate || selectedContract.ContractStartDate), mono: true, tone: 'text-ink' },
            ].map(f => (
              <div key={f.k}>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-ink-faint mb-0.5">{f.k}</dt>
                <dd className={`${f.tone} font-semibold ${f.mono ? 'font-mono' : 'text-xs'}`}>{f.v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="space-y-4 font-app">
      <div data-workspace-panel className={`${PANEL} overflow-hidden`}>
        <div className="px-4 py-3.5 border-b border-line/60 flex flex-wrap items-center justify-between gap-3 bg-surface/75 backdrop-blur-md">
          <div className="flex items-baseline gap-2.5">
            <span className={`${SECTION_LABEL} uppercase tracking-wider text-[11px]`}>
              {t('schedule.title')}
            </span>
            {schedules.length > 0 && (
              <span className="text-xs text-ink-muted">
                <span className="font-mono text-pos font-bold">{settledCount}</span>
                <span className="text-ink-faint">/</span>
                <span className="font-mono font-bold">{schedules.length}</span> {t('schedule.settledCount')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenEarlySettlement && (
              <button
                type="button"
                onClick={onOpenEarlySettlement}
                disabled={!canEarlySettle}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-xl border transition-all duration-150 flex items-center gap-1.5 shadow-xs cursor-pointer ${
                  canEarlySettle
                    ? 'bg-panel text-ink border-line hover:border-accent hover:text-accent shadow-2xs'
                    : 'bg-surface text-ink-faint border-line/60 opacity-60 cursor-not-allowed'
                }`}
                title={canEarlySettle ? 'Tất toán toàn bộ khoản vay trước hạn, chốt lãi thực tế và cắt bỏ các kỳ tương lai' : 'Khoản vay đã tất toán hoặc không còn dư nợ'}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                <span>Tất toán trước hạn</span>
              </button>
            )}

            {onQuickSettleAll && <>
              <label className="sr-only" htmlFor="quick-collection-delay">Ngày thu nhanh</label>
              <select id="quick-collection-delay" value={quickDelay} onChange={event => setQuickDelay(Number(event.target.value))}
                className="rounded-md border border-line bg-panel px-2 py-1.5 text-xs text-ink">
                <option value={0}>Đúng hạn</option>
                {Array.from({ length: 9 }, (_, index) => index + 1).map(days => <option key={days} value={days}>Trễ {days} ngày</option>)}
              </select>
              <button
                type="button"
                onClick={() => onQuickSettleAll(quickDelay)}
                disabled={!canQuickCollect}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-xl border transition-all duration-150 flex items-center gap-1.5 shadow-md shadow-accent/20 cursor-pointer ${
                  canQuickCollect
                    ? 'bg-accent text-accent-ink border-accent hover:opacity-95'
                    : 'bg-surface text-ink-faint border-line/60 opacity-60 cursor-not-allowed'
                }`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thu nhanh</span>
              </button>
            </>}

            {selectedContract && onCollectPeriods && (
              <PeriodCollectionDialog key={selectedContract.Id} schedules={schedules} today={today}
                disabled={loading || !!error || isContractSettled}
                onSave={delays => onCollectPeriods(selectedContract.Id, delays)} />
            )}

            <div className="inline-flex rounded-xl bg-surface p-0.5 border border-line/70 shadow-2xs" role="group" aria-label={t('schedule.density')}>
              {(['cozy', 'compact'] as Density[]).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDensity(d)}
                  aria-pressed={density === d}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-lg uppercase tracking-[0.08em] transition-all cursor-pointer ${
                    density === d ? 'bg-panel text-ink border border-line shadow-2xs' : 'border border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {d === 'cozy' ? t('schedule.densityCozy') : t('schedule.densityCompact')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[min(70vh,640px)] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse font-app">
            <thead className="sticky top-0 z-20 bg-panel-muted border-b border-line text-ink-muted shadow-2xs">
              <tr>
                <th className={`${headCell} sticky left-0 z-30 w-20`}>{t('schedule.period')}</th>
                <th className={headCell}>{t('schedule.status')}</th>
                <th className={headCell}>{t('schedule.dueDate')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.overdueDays')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.principal')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.interest')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.penalty')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.due')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.unpaid')}</th>
                <th className={headCell}>{t('schedule.paymentDate')}</th>
                <th className={`${headCell} text-right`}>{t('schedule.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/40">
              {error ? (
                <tr><td colSpan={11} className="py-8 px-4 text-neg"><span role="alert">{error}</span></td></tr>
              ) : loading ? (
                <tr><td colSpan={11} className="py-8 text-center text-ink-muted"><span role="status">Đang tải lịch trả nợ…</span></td></tr>
              ) : !selectedContract ? (
                <tr><td colSpan={11} className="text-center py-12 text-ink-faint">{t('schedule.emptyNoContract')}</td></tr>
              ) : schedules.length === 0 ? (
                <tr><td colSpan={11} className="text-center py-12 text-ink-faint">
                  {t('schedule.emptyNoSchedule')}
                </td></tr>
              ) : rows.map(({ s, o }) => {
                const daThuDu = o.isSettled;
                const isOverdue = o.isOverdue;
                const effectiveOverdueDays = o.overdueDays;
                const isSelectedRow = selectedScheduleId === s.Id;

                const rail = isOverdue ? 'border-l-neg' : daThuDu ? 'border-l-pos' : 'border-l-transparent';

                return (
                  <tr
                    key={s.Id}
                    onClick={() => setSelectedScheduleId(s.Id)}
                    className={`border-b border-line/40 border-l-2 ${rail} cursor-pointer transition-colors duration-150 ${
                      isSelectedRow ? 'bg-accent-soft/80 font-medium' : 'hover:bg-accent/[0.04]'
                    }`}
                  >
                    <td className={`${cell} sticky left-0 z-10 font-mono font-semibold text-ink ${isSelectedRow ? 'bg-accent-soft' : 'bg-panel'}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <input
                          type="radio"
                          name="selectedSchedulePeriod"
                          checked={isSelectedRow}
                          onChange={() => setSelectedScheduleId(s.Id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`${t('schedule.viewPeriod')} ${s.PeriodNumber}`}
                          className="w-3.5 h-3.5 accent-accent cursor-pointer align-middle"
                        />
                        <span>{s.PeriodNumber}</span>
                        {s.PeriodNumber === schedules.length && isBulletPrincipal(selectedContract) && (
                          <span className="px-1 py-0.2 rounded text-[9px] font-sans font-bold bg-accent-soft text-accent border border-accent/30" title="Kỳ đáo hạn / Tất toán gốc KUNN">
                            Đáo hạn
                          </span>
                        )}
                      </span>
                    </td>
                    <td className={cell}>
                      {daThuDu ? (
                        <span className="inline-flex items-center gap-1.5 text-pos font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-pos" aria-hidden="true" />
                          {t('schedule.statusPaid')}
                        </span>
                      ) : isOverdue ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neg text-surface font-bold text-[10px] uppercase tracking-[0.06em]">
                          {t('schedule.statusOverdue')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-ink-muted">
                          <span className="w-1.5 h-1.5 rounded-full bg-line-strong" aria-hidden="true" />
                          {t('schedule.statusPending')}
                        </span>
                      )}
                    </td>
                    <td className={`${cell} font-mono text-ink`}>{fmtDate(s.DueDate)}</td>
                    <td className={`${cell} text-right font-mono ${effectiveOverdueDays > 0 ? 'text-neg font-semibold' : 'text-ink-faint'}`}>
                      {effectiveOverdueDays > 0 ? effectiveOverdueDays : '–'}
                    </td>
                    <td className={`${cell} text-right font-mono text-ink`}>{num(o.principal.due)}</td>
                    <td className={`${cell} text-right font-mono text-ink`}>{num(o.interest.due)}</td>
                    <td className={`${cell} text-right font-mono ${o.penalty.due > 0 ? 'text-neg' : 'text-ink-faint'}`}>{num(o.penalty.due)}</td>
                    <td className={`${cell} text-right font-mono font-semibold text-ink`}>{num(o.total.due)}</td>
                    <td className={`${cell} text-right font-mono ${o.total.unpaid > 0 ? 'text-neg font-semibold' : 'text-ink-faint'}`}>
                      {num(o.total.unpaid)}
                    </td>
                    <td className={`${cell} font-mono ${s.PaymentDate ? 'text-ink-muted' : 'text-ink-faint'}`}>
                      {s.PaymentDate ? fmtDate(s.PaymentDate) : '–'}
                    </td>
                    <td
                      className={`${cell} text-right`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openPaymentModal(s);
                        }}
                        className="px-2 py-1 rounded-md border border-line text-ink-muted text-[11px] font-semibold hover:border-accent hover:text-accent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {t('schedule.record')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {schedules.length > 0 && (
              <tfoot className="sticky bottom-0 bg-panel-muted border-t-2 border-line shadow-md z-20">
                <tr className="border-t border-line-strong font-bold">
                  <td className={`${cell} sticky left-0 z-20 bg-panel-muted text-ink font-bold text-xs`} colSpan={4}>
                    {t('schedule.total')}
                  </td>
                  <td className={`${cell} text-right font-mono font-bold text-ink`}>{fmtNumber(grandParts.principal)}</td>
                  <td className={`${cell} text-right font-mono font-bold text-ink`}>{fmtNumber(grandParts.interest)}</td>
                  <td className={`${cell} text-right font-mono font-bold ${grandParts.penalty > 0 ? 'text-neg' : 'text-ink-faint'}`}>{fmtNumber(grandParts.penalty)}</td>
                  <td className={`${cell} text-right font-mono font-bold text-ink`}>
                    {fmtNumber(grandTotal.due)}
                  </td>
                  <td className={`${cell} text-right font-mono font-bold ${grandTotal.unpaid > 0 ? 'text-neg' : 'text-ink-faint'}`}>
                    {fmtNumber(grandTotal.unpaid)}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {selectedContract && (
        <div>
          <PeriodDetailCard
            selectedContract={selectedContract}
            selectedSchedule={selectedScheduleObj}
            asOfDate={today}
          />
        </div>
      )}
      </div>
    </div>
  );
};
