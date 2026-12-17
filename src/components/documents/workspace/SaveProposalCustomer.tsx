import {UserPlus} from 'lucide-react';
import type {DocsState} from '../../../hooks/useDocsWorkspace';
import {useProposalCustomer} from '../../../hooks/useProposalCustomer';
import type {Proposal} from '../../../lib/appraisal/proposal';
import {Button} from '../../ui/Button';
import {Dialog,DialogHeader,DialogTitle,DialogContent,DialogFooter,DialogDescription} from '../../ui/Dialog';

const control='mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-normal';

export function SaveProposalCustomer({c,row}:{c:DocsState;row:Proposal}){
  const m=useProposalCustomer(c,row);
  if(!m.allowed)return null;
  return <>
    <Button variant="secondary" leftIcon={<UserPlus size={16}/>} onClick={m.show}>Lưu vào Danh sách KH</Button>
    <Dialog open={m.open} onOpenChange={open=>{if(!open)m.close();}}>
      <DialogContent size="sm" hideCloseButton={m.busy}>
        <DialogHeader>
          <DialogTitle>Lưu vào Danh sách KH</DialogTitle>
          <DialogDescription>{row.name}</DialogDescription>
        </DialogHeader>
        <form className="overflow-auto text-sm text-ink" onSubmit={e=>{e.preventDefault();void m.save();}}>
          <fieldset disabled={m.busy} className="space-y-4 p-5 font-medium">
            <label className="block">CIF khách hàng<input required autoComplete="off" className={control} value={m.cif} onChange={e=>m.setCif(e.target.value)}/></label>
            <label className="block">Tình trạng hôn nhân
              <select className={control} required disabled={!!row.values.partner} value={m.status} onChange={e=>m.setStatus(e.target.value)}>
                <option value="">Chọn tình trạng hôn nhân</option>
                {['Độc thân','Đã kết hôn','Ly hôn','Góa'].map(label=><option key={label}>{label}</option>)}
              </select>
            </label>
            {row.values.partner && <>
              <div>Người hôn phối <strong>{row.form?row.values.partnerName:row.values['9.0']}</strong></div>
              <label className="block">CIF người hôn phối (nếu có)<input className={control} readOnly={!!m.linked} value={m.partnerCif} onChange={e=>m.setPartnerCif(e.target.value)}/></label>
            </>}
            {m.error && <p role="alert" className="text-neg">{m.error}</p>}
          </fieldset>
          <DialogFooter>
            <Button variant="secondary" disabled={m.busy} onClick={m.close}>Hủy</Button>
            <Button type="submit" loading={m.busy}>Lưu khách hàng</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
