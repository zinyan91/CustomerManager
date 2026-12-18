import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Field, Input, Select, Textarea } from '../ui/Field';
import { controlClass } from '../ui/controlClass';
import { Button } from '../ui/Button';
import { DateInput } from '../DateInput';
import { LOAN_PURPOSES } from '../../lib/loanProductRules';
import { signedDays } from '../../lib/pledgeLoanMath';
import { fmtNumber } from '../../lib/utils';
import type { BookRow } from '../../lib/savingsPledgeView';
import type { PledgeBundle } from '../../types';
import { useLoanFormState } from '../../hooks/useLoanFormState';
import type { SavingsPledgeController } from '../../hooks/useSavingsPledgeController';
import { DecimalInput, MoneyInput } from './inputs';
import { WarningNote } from './shared';

interface Props {
  form: SavingsPledgeController['loanForm'];
  bookRows: BookRow[];
  bundle: PledgeBundle;
}

export function PledgeLoanForm({ form, bookRows, bundle }: Props) {
  const state = useLoanFormState(form.initial, form.initialLinks, bundle);
  const v = state.values;
  const openBooks = bookRows.filter((r) => !r.book.IsClosed);
  const multi = state.links.length > 1;
  const covered = state.effectiveLinks.reduce((s, l) => s + l.PrincipalCovered, 0);
  const days = v.DisbursementDate && v.DueDate && v.DueDate > v.DisbursementDate ? signedDays(v.DisbursementDate, v.DueDate) : null;
  const unused = openBooks.filter((r) => !state.links.some((l) => l.SavingsBookId === r.book.Id));

  const setLink = (index: number, patch: Partial<{ SavingsBookId: number; PrincipalCovered: number }>) =>
    state.setLinks(state.links.map((l, i) => (i === index ? { ...l, ...patch } : l)));

  return (
    <Dialog open={form.open} onOpenChange={(open) => !open && form.close()}>
      <DialogContent size="xl" className="p-0 overflow-hidden max-h-[90vh]">
        <DialogHeader className="p-4 border-b border-line">
          <DialogTitle>{form.initial.Id ? `Sửa khoản vay ${form.initial.ContractNumber}` : 'Tạo khoản vay cầm cố'}</DialogTitle>
        </DialogHeader>
        <div className="p-4 space-y-4 overflow-y-auto max-h-[65vh]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Số HĐ cầm cố" htmlFor="pl-number" required>
              <Input id="pl-number" value={v.ContractNumber ?? ''} onChange={(e) => state.setField('ContractNumber', e.target.value)} />
            </Field>
            <Field label="Mục đích" htmlFor="pl-purpose">
              <Select id="pl-purpose" value={v.LoanPurpose ?? ''} onChange={(e) => state.setField('LoanPurpose', e.target.value || null)}>
                <option value="">—</option>
                {LOAN_PURPOSES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </Select>
            </Field>
            <Field label="Số tiền vay" htmlFor="pl-amount" required>
              <MoneyInput id="pl-amount" value={v.Amount} onChange={(n) => state.setField('Amount', n)} />
            </Field>
            <Field label="Lãi suất (%/năm)" htmlFor="pl-rate" required>
              <DecimalInput id="pl-rate" value={v.InterestRate} onChange={(n) => state.setField('InterestRate', n ?? undefined)} />
            </Field>
            <Field label="Ngày giải ngân" htmlFor="pl-disb" required>
              <DateInput id="pl-disb" className={controlClass()} value={v.DisbursementDate ?? ''} onChange={(d) => state.setField('DisbursementDate', d)} />
            </Field>
            <Field label="Ngày đến hạn" htmlFor="pl-due" required hint={days !== null ? `${days} ngày` : undefined}>
              <DateInput id="pl-due" className={controlClass()} value={v.DueDate ?? ''} onChange={(d) => state.setField('DueDate', d)} />
            </Field>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[length:var(--fs-label)] font-bold uppercase tracking-wider text-ink-muted">Sổ tiết kiệm bảo đảm</span>
              {multi && (
                <span className={`text-xs tabular-nums ${covered === (v.Amount ?? 0) ? 'text-ink-muted' : 'text-warn'}`}>
                  Đã chia {fmtNumber(covered)} / {fmtNumber(v.Amount ?? 0)}
                </span>
              )}
            </div>
            <div className="space-y-2">
              {multi && (
                <div className="grid grid-cols-[1fr_11rem_auto] gap-2 text-[11px] text-ink-muted">
                  <span>Sổ</span>
                  <span className="text-right">Phần gốc vay bảo đảm</span>
                  <span className="w-10" />
                </div>
              )}
              {state.links.map((l, i) => {
                const row = bookRows.find((r) => r.book.Id === l.SavingsBookId);
                return (
                  <div key={i} className={`grid gap-2 items-center ${multi ? 'grid-cols-[1fr_11rem_auto]' : 'grid-cols-[1fr_auto]'}`}>
                    <Select aria-label="Sổ bảo đảm" value={l.SavingsBookId} onChange={(e) => setLink(i, { SavingsBookId: Number(e.target.value) })}>
                      {[...(row ? [row] : []), ...unused].map((r) => (
                        <option key={r.book.Id} value={r.book.Id}>
                          {r.book.BookNumber} · {fmtNumber(r.book.Amount)}
                        </option>
                      ))}
                    </Select>
                    {multi && (
                      <MoneyInput id={`pl-cover-${i}`} ariaLabel={`Phần gốc vay bảo đảm bởi sổ ${row?.book.BookNumber ?? ''}`}
                        value={l.PrincipalCovered} onChange={(n) => setLink(i, { PrincipalCovered: n })} />
                    )}
                    <Button variant="ghost" size="sm" onClick={() => state.setLinks(state.links.filter((_, j) => j !== i))}>Bỏ</Button>
                  </div>
                );
              })}
            </div>
            {unused.length > 0 && (
              <Button variant="secondary" size="sm" className="mt-2"
                onClick={() => state.setLinks([...state.effectiveLinks, { SavingsBookId: unused[0].book.Id, PrincipalCovered: Math.max(0, (v.Amount ?? 0) - covered) }])}>
                Thêm sổ
              </Button>
            )}
            {openBooks.length === 0 && <p className="text-xs text-ink-muted">Khách hàng chưa có sổ tiết kiệm nào đang hiệu lực.</p>}
          </div>

          <Field label="Ghi chú" htmlFor="pl-note">
            <Textarea id="pl-note" rows={2} value={v.Note ?? ''} onChange={(e) => state.setField('Note', e.target.value || null)} />
          </Field>

          {state.warnings.map((w) => <WarningNote key={w}>{w}</WarningNote>)}
          {form.error && <p role="alert" className="text-xs font-semibold text-neg">{form.error}</p>}
        </div>
        <DialogFooter className="p-4 border-t border-line">
          <Button variant="secondary" onClick={form.close}>Huỷ</Button>
          <Button loading={form.saving} onClick={() => void form.submit(v, state.effectiveLinks)}>Lưu khoản vay</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
