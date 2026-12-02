import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { PROGRAM_FIELDS, sectionsFor } from '../../lib/rateProgramDraft';
import type { RateProgram } from '../../lib/rateQuote';
import { useRateProgramDraft } from '../../hooks/useRateProgramDraft';
import { RateDraftCellInput } from './RateDraftCellInput';
import { RateDraftChanges } from './RateDraftChanges';
import { RateDraftSectionTable } from './RateDraftSectionTable';

interface Props {
  draft: RateProgram;
  programs: readonly RateProgram[];
  reload: () => Promise<void> | void;
  onClose: () => void;
}

/**
 * Sửa bản nháp chương trình lãi suất rồi xác nhận đã đối chiếu văn bản gốc.
 * Bước xác nhận hiện các ô khác kỳ trước; người xác nhận phải tick đã đối chiếu mới bấm được.
 */
export function RateProgramDraftDialog({ draft, programs, reload, onClose }: Props) {
  const d = useRateProgramDraft(draft, programs, reload);
  const [step, setStep] = useState<'edit' | 'confirm'>('edit');
  const [checked, setChecked] = useState(false);
  const previousLabel = d.previous ? `${d.previous.DocumentNumber} (kỳ trước)` : null;

  const goConfirm = () => {
    if (d.errors.length > 0) return;
    setChecked(false);
    setStep('confirm');
  };
  const confirm = async () => {
    if (await d.verify()) onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent size="full" className="p-0 overflow-hidden max-h-[92vh]">
        <DialogHeader>
          <DialogTitle>{step === 'edit' ? `Bản nháp ${draft.DocumentNumber}` : `Xác nhận đối chiếu ${draft.DocumentNumber}`}</DialogTitle>
          <DialogDescription>
            {step === 'edit'
              ? (previousLabel ? `So với ${previousLabel}.` : 'Chưa có kỳ trước đã xác nhận để so.')
              : 'Rà các ô dưới đây với văn bản gốc. Sau khi xác nhận, số liệu bị khóa; muốn sửa phải nhân bản ra bản nháp mới.'}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!d.data && d.busy && <p className="text-xs text-ink-muted">Đang đọc bản nháp…</p>}
          {d.data && step === 'edit' && (
            <>
              <section aria-labelledby="rate-draft-program" className="space-y-2">
                <h3 id="rate-draft-program" className="text-sm font-semibold text-ink">Thông tin chung</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {PROGRAM_FIELDS.map(f => (
                    <label key={f.key} className={`block text-xs text-ink-muted ${f.kind === 'longtext' ? 'sm:col-span-2' : ''}`}>
                      <span className="mb-1 block font-semibold">{f.label}{f.required ? ' *' : ''}</span>
                      <RateDraftCellInput field={f} value={d.data!.program[f.key]} onChange={v => d.setProgramField(f.key, v)} ariaLabel={f.label} />
                    </label>
                  ))}
                </div>
              </section>
              {sectionsFor(draft.Kind).map(s => (
                <RateDraftSectionTable key={s.id} section={s} rows={d.data!.sections[s.id] ?? []}
                  onCell={(i, k, v) => d.setCell(s.id, i, k, v)} onAdd={() => d.addRow(s.id)} onRemove={i => d.removeRow(s.id, i)} />
              ))}
            </>
          )}
          {d.data && step === 'confirm' && (
            <>
              <RateDraftChanges changes={d.changes} previousLabel={previousLabel} />
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
                Tôi đã đối chiếu số liệu trên với văn bản gốc {draft.DocumentNumber}.
              </label>
            </>
          )}
        </div>

        <DialogFooter className="items-center">
          <div role="status" className="mr-auto text-xs">
            {d.error && <span className="text-neg">{d.error}</span>}
            {!d.error && step === 'edit' && d.errors.length > 0 && <span className="text-neg">{d.errors[0]}{d.errors.length > 1 ? ` (còn ${d.errors.length - 1} lỗi khác)` : ''}</span>}
            {!d.error && d.errors.length === 0 && d.message && <span className="text-ink-muted">{d.message}</span>}
          </div>
          {step === 'edit' ? (
            <>
              <Button variant="secondary" onClick={onClose}>Đóng</Button>
              <Button variant="secondary" onClick={() => void d.save()} disabled={!d.dirty || d.busy} loading={d.busy && d.dirty}>Lưu nháp</Button>
              <Button onClick={goConfirm} disabled={!d.data || d.busy || d.errors.length > 0} leftIcon={<ShieldCheck className="h-4 w-4" />}>
                Xác nhận đã đối chiếu…
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setStep('edit')} disabled={d.busy}>Quay lại sửa</Button>
              <Button onClick={() => void confirm()} disabled={!checked || d.busy} loading={d.busy}>Xác nhận</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
