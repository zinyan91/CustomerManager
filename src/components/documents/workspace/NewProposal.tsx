import {formTitle} from '../../../lib/appraisal/reportParts';
import {supportsPartner} from '../../../lib/appraisal/partner';
import {forms} from '../../../lib/appraisal/forms';
import {useProposalBorrowers} from '../../../hooks/useProposalBorrowers';
import {useState} from 'react';
import type {DocsState} from '../../../hooks/useDocsWorkspace';
import {CustomerPicker} from '../../ui/CustomerPicker';
import {Button} from '../../ui/Button';

const input='mt-2 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-normal focus:border-accent';

export function NewProposal({c}:{c:DocsState}) {
  const [manual,setManual]=useState(false);
  const [name,setName]=useState('');
  const [partner,setPartner]=useState(false);
  const [spouse,setSpouse]=useState('');
  const [linked,setLinked]=useState<number|null>(null);
  const [lookup,setLookup]=useState(false);
  const {customers,loadingCustomers}=c.legacy;
  const borrowers=useProposalBorrowers(customers);
  return <section className="mx-auto my-5 max-w-xl rounded-xl border border-line bg-panel p-5 sm:p-6 space-y-5">
    <select aria-label="Biểu mẫu" className="w-full text-base font-bold bg-panel py-2 border-b border-line" value={c.selected} onChange={e=>c.openForm(e.target.value)}>
      <option value="giai_ngan">Hồ sơ giải ngân</option>
      {forms.filter(f=>f.folder!==2).map(f=><option key={f.id} value={f.id}>{formTitle(f.id)}</option>)}
    </select>
    <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1 border border-line">
      {['Khách hàng hiện hữu','Khách hàng mới'].map((label,index)=><button key={label} type="button"
        className="py-2 px-2 rounded-md text-sm font-semibold cursor-pointer aria-pressed:bg-panel aria-pressed:text-accent"
        aria-pressed={manual===Boolean(index)} onClick={()=>setManual(Boolean(index))}>{label}</button>)}
    </div>
    {manual?<form className="space-y-5" onSubmit={event=>{
      event.preventDefault();
      if(name.trim())c.startManual(name.trim(),partner?(lookup?linked??'':spouse.trim()):undefined);
    }}>
      <label className="block font-medium">Họ và tên người vay
        <input autoComplete="off" className={input} value={name} onChange={e=>setName(e.target.value)}/>
      </label>
      {supportsPartner(c.selected) && <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" className="size-4 accent-accent" checked={partner} onChange={e=>setPartner(e.target.checked)}/>Có người hôn phối
      </label>}
      {partner && <div className="space-y-2">
        <div className="flex flex-wrap justify-between gap-2">
          <label htmlFor="spouse-name" className="font-medium">Họ và tên người hôn phối</label>
          <button type="button" className="text-accent cursor-pointer font-semibold" onClick={()=>setLookup(!lookup)}>{lookup?'Nhập tay':'Chọn từ danh sách KH'}</button>
        </div>
        {lookup?<CustomerPicker customers={customers} selectedCustomerId={linked} onSelectCustomer={setLinked}
          ariaLabel="Chọn người hôn phối" placeholder="Chọn người hôn phối"/>:
          <input id="spouse-name" autoComplete="off" className={input} value={spouse} onChange={e=>setSpouse(e.target.value)}/>}
      </div>}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={()=>c.navigate('home')}>Hủy</Button>
        <Button type="submit" disabled={!name.trim() || (partner && lookup && linked===null)}>Tạo biểu mẫu</Button>
      </div>
    </form>:<>
      {borrowers.error?<div role="alert" className="text-neg">{borrowers.error} <Button onClick={borrowers.retry}>Thử lại</Button></div>
        :loadingCustomers || borrowers.loading?<p role="status">Đang tải…</p>:<CustomerPicker customers={borrowers.customers} selectedCustomerId={null} onSelectCustomer={c.start} ariaLabel="Chọn khách hàng" placeholder="Chọn khách hàng"/>}
      <button className="text-accent font-semibold cursor-pointer" onClick={()=>c.navigate('home')}>Quay lại Tổng quan</button>
    </>}
  </section>;
}

