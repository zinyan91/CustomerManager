import { useRef, useState, type FormEvent } from 'react';
import type { RepaymentSchedule } from '../../types';
import { isScheduleFullySettled } from '../../lib/loanMath';
import { collectionDateForDelay, hasRecordedCollection, type CollectionDelays } from '../../lib/paymentCollection';
import { fmtDate } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../ui/Dialog';

interface PeriodCollectionDialogProps {
  schedules: readonly RepaymentSchedule[];
  today: string;
  disabled: boolean;
  onSave: (delays: CollectionDelays) => Promise<void>;
}

export function PeriodCollectionDialog({ schedules, today, disabled, onSave }: PeriodCollectionDialogProps) {
  const [open, setOpen] = useState(false);
  const [daysById, setDaysById] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const firstInput = useRef<HTMLInputElement>(null);
  const rows = schedules.map(schedule => {
    const recorded = hasRecordedCollection(schedule) || isScheduleFullySettled(schedule);
    const editable = !recorded && collectionDateForDelay(schedule, 0, today) !== null;
    const days = daysById[schedule.Id] ?? '';
    const paymentDate = editable && /^\d+$/.test(days) ? collectionDateForDelay(schedule, Number(days), today) : null;
    return { schedule, recorded, editable, days, paymentDate, invalid: editable && days !== '' && !paymentDate };
  });
  const chosen = rows.filter(row => row.paymentDate);
  const invalid = rows.some(row => row.invalid);
  const firstEditableId = rows.find(row => row.editable)?.schedule.Id;

  const close = () => {
    setOpen(false);
    setDaysById({});
    setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chosen.length || invalid || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(Object.fromEntries(chosen.map(row => [row.schedule.Id, Number(row.days)])));
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => {
      if (saving) return;
      if (next) setOpen(true);
      else close();
    }}>
      <DialogTrigger asChild>
        <Button variant="secondary" disabled={disabled || !rows.some(row => row.editable)}>
          Thu chi tiết theo kỳ
        </Button>
      </DialogTrigger>
      <DialogContent size="2xl" hideCloseButton={saving}
        className="max-h-[85dvh] max-w-[calc(100%_-_1rem)] overflow-hidden bg-panel"
        onOpenAutoFocus={event => {
          if (!firstInput.current) return;
          event.preventDefault();
          firstInput.current.focus();
        }}>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>Thu chi tiết theo kỳ</DialogTitle>
            <DialogDescription>Nhập 0 nếu trả đúng hạn. Để trống kỳ chưa thu.</DialogDescription>
          </DialogHeader>
          <div className="border-b border-line px-3 py-2 sm:px-5">
            <Button size="sm" variant="secondary" disabled={saving || !rows.some(row => row.editable && !row.days)}
              onClick={() => setDaysById(previous => ({
                ...previous,
                ...Object.fromEntries(rows.filter(row => row.editable && !row.days).map(row => [row.schedule.Id, '0'])),
              }))}>
              Điền đúng hạn cho kỳ còn trống
            </Button>
          </div>
          <div className="min-h-0 overflow-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead className="sticky top-0 z-10 bg-panel-muted text-ink">
                <tr>
                  <th scope="col" className="px-3 py-2">Kỳ</th>
                  <th scope="col" className="px-2 py-2">Đến hạn</th>
                  <th scope="col" className="px-2 py-2">Ngày trễ</th>
                  <th scope="col" className="px-2 py-2">Ngày thực trả</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ schedule, recorded, editable, days, paymentDate, invalid: invalidRow }) => (
                  <tr key={schedule.Id} className="border-b border-line">
                    <th scope="row" className="px-3 py-2 font-medium">{schedule.PeriodNumber}</th>
                    <td className="whitespace-nowrap px-2 py-2">{fmtDate(schedule.DueDate)}</td>
                    {editable ? <>
                      <td className="px-2 py-1">
                        <input
                          ref={schedule.Id === firstEditableId ? firstInput : undefined}
                          aria-label={`Ngày trễ kỳ ${schedule.PeriodNumber}`}
                          aria-invalid={invalidRow}
                          inputMode="numeric"
                          className="min-h-11 w-14 rounded-md border border-line bg-panel px-2 text-right focus-visible:outline-2 focus-visible:outline-accent aria-invalid:border-neg sm:min-h-9 sm:w-16"
                          disabled={saving}
                          value={days}
                          onChange={event => setDaysById(previous => ({ ...previous, [schedule.Id]: event.target.value }))}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">{paymentDate ? fmtDate(paymentDate) : '—'}</td>
                    </> : <>
                      <td className="px-2 py-2 text-ink-muted">{recorded ? schedule.OverdueDays ?? '—' : '—'}</td>
                      <td className="px-2 py-2 text-ink-muted">
                        {recorded ? (schedule.PaymentDate ? fmtDate(schedule.PaymentDate) : 'Đã ghi nhận thu') : 'Chưa đến hạn'}
                      </td>
                    </>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(error || invalid) && <p role="alert" className="px-3 py-2 text-sm text-neg sm:px-5">
            {error || 'Ngày trễ phải là số nguyên không âm và ngày thực trả không được sau hôm nay.'}
          </p>}
          <DialogFooter className="items-stretch">
            <Button variant="secondary" onClick={close} disabled={saving}>Đóng</Button>
            <Button type="submit" loading={saving} disabled={!chosen.length || invalid}>
              Ghi nhận thu đủ{chosen.length > 0 ? ` (${chosen.length} kỳ)` : ''}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
