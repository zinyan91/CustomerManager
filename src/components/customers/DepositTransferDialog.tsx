import type { Customer } from '../../types';
import type { DepositRecipient } from '../../lib/api/depositManagementApi';
import { useDepositTransfer } from '../../hooks/useDepositTransfer';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Select } from '../ui/Field';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../lib/uiClasses';

interface Props {
  customer: Customer;
  previous: string | null;
  currentName?: string;
  onClose: () => void;
  onTransferred: (recipient: DepositRecipient) => void;
}

export function DepositTransferDialog({ customer, previous, currentName, onClose, onTransferred }: Props) {
  const form = useDepositTransfer(customer.Id, previous, onTransferred);
  return (
    <Dialog open onOpenChange={open => { if (!open && !form.saving) onClose(); }}>
      <DialogContent size="md" hideCloseButton={form.saving}>
        <DialogHeader>
          <DialogTitle>Chuyển giao KH tiền gửi</DialogTitle>
          <DialogDescription>{customer.FullName} · CIF {customer.CifKh}</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => { event.preventDefault(); void form.submit(); }}>
          <div className="grid gap-4 p-5 text-sm text-ink">
            <div>
              <div className="mb-1 text-xs text-ink-muted">Nhân sự giao dịch hiện tại</div>
              <strong>{currentName ?? previous ?? 'Chưa phân công'}</strong>
            </div>
            <div>
              <label className="mb-1 block font-semibold" htmlFor="deposit-recipient">Người nhận</label>
              <Select id="deposit-recipient" value={form.code} disabled={!form.recipients?.length || form.saving}
                onChange={event => form.setCode(event.target.value)}>
                <option value="">{!form.recipients && !form.error ? 'Đang tải…' : 'Chọn người nhận'}</option>
                {form.recipients?.map(row => <option key={row.Code} value={row.Code}>{row.Name} · {row.Code}</option>)}
              </Select>
            </div>
            {form.error ? <p role="alert" className="text-neg">{form.error}</p>
              : form.recipients?.length === 0 && <p>Không có nhân sự khác đủ điều kiện nhận tiền gửi.</p>}
          </div>
          <DialogFooter>
            <button type="button" className={BTN_SECONDARY + ' px-4 py-2 text-sm'} disabled={form.saving} onClick={onClose}>Hủy</button>
            <button type="submit" className={BTN_PRIMARY + ' px-4 py-2 text-sm disabled:opacity-50'} disabled={!form.canSubmit}>
              {form.saving ? 'Đang chuyển…' : 'Chuyển giao'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
