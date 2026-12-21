import type { CreditContract } from '../../types';
import { useApprovalExtension } from '../../hooks/useApprovalExtension';
import { approvalEnd } from '../../lib/approvalExtension';
import { BTN_PRIMARY, BTN_SECONDARY, UI } from '../../lib/uiClasses';
import { fmtDate } from '../../lib/utils';
import { DateInput } from '../DateInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';

interface Props {
  contract: CreditContract;
  today: string;
  onClose: () => void;
  onExtended: (contract: CreditContract) => void;
}

const input = `w-full rounded-xl border p-2.5 ${UI.inputStyle}`;

export function ApprovalExtensionDialog({ contract, today, onClose, onExtended }: Props) {
  const { entry, setEntry, initial, setInitial, saving, error, save } = useApprovalExtension(contract, today, onExtended);
  const current = approvalEnd(contract);
  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent size="lg" aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto max-sm:!w-[calc(100%-1rem)]">
        <DialogHeader><DialogTitle>Gia hạn sau tái đánh giá</DialogTitle></DialogHeader>
        <form className="space-y-4 p-5 text-sm" onSubmit={e => { e.preventDefault(); void save(); }}>
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{contract.HdtdNumber}</strong>
            <span>HĐTD đến {fmtDate(contract.ContractEndDate)}</span>
          </div>
          {current ? <p>Hạn phê duyệt hiện tại <strong>{fmtDate(current)}</strong></p> : (
            <div>
              <label htmlFor="approval-initial" className={UI.labelStyle}>Hạn phê duyệt ban đầu</label>
              <DateInput id="approval-initial" className={input} required value={initial} onChange={d => setInitial(d ?? '')} />
            </div>
          )}
          <label className="block">
            <span className={UI.labelStyle}>Hình thức gia hạn</span>
            <select className={input} value={entry.kind} onChange={e =>
              setEntry({ ...entry, kind: e.target.value === 'amendment' ? 'amendment' : 'existing' })}>
              <option value="existing">Gia hạn HĐTD hiện hữu</option>
              <option value="amendment">Sửa đổi, bổ sung HĐTD</option>
            </select>
          </label>
          {entry.kind === 'amendment' && (
            <label className="block">
              <span className={UI.labelStyle}>Số văn bản sửa đổi, bổ sung</span>
              <input required className={input} value={entry.documentNo}
                onChange={e => setEntry({ ...entry, documentNo: e.target.value })} />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="approval-review" className={UI.labelStyle}>Ngày tái đánh giá</label>
              <DateInput required id="approval-review" className={input} value={entry.reviewedOn}
                onChange={d => setEntry({ ...entry, reviewedOn: d ?? '' })} />
            </div>
            <div>
              <label htmlFor="approval-until" className={UI.labelStyle}>Hạn phê duyệt mới</label>
              <DateInput required id="approval-until" className={input} value={entry.until}
                onChange={d => setEntry({ ...entry, until: d ?? '' })} />
            </div>
          </div>
          {error && <div role="alert" className="text-neg">{error}</div>}
          <div className="flex justify-end gap-2">
            <button type="button" className={`${BTN_SECONDARY} px-4 py-2.5`} disabled={saving} onClick={onClose}>Hủy</button>
            <button type="submit" className={`${BTN_PRIMARY} px-4 py-2.5`} disabled={saving}>Lưu gia hạn</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
