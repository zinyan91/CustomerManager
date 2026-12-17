import type { Customer } from '../../../types';
import type { FormValues } from '../../../types/appraisal';
import { supportsPartner } from '../../../lib/appraisal/partner';
import { CustomerPicker } from '../../ui/CustomerPicker';

interface Props {
  id:string;
  customers:Customer[];
  customerId:number|null;
  choose:(id:number|null)=>void;
  values:FormValues;
  change:(key:string,value:string)=>void;
}

export function AppraisalCustomers({id,customers,customerId,choose,values,change}:Props) {
  const primary = id==='BM06'||id==='BM07'?'Chọn người vay':'Chọn khách hàng';
  return <div className={supportsPartner(id)?'grid grid-cols-1 sm:grid-cols-2 gap-2':'min-w-0'}>
    <CustomerPicker customers={customers} selectedCustomerId={customerId} onSelectCustomer={choose}
      placeholder={primary} ariaLabel={primary}/>
    <PartnerPicker {...{id,customers,customerId,values,change}}/>
  </div>;
}

export function PartnerPicker({id,customers,customerId,values,change}:Omit<Props,'choose'>){
  const label = id==='BM09'||id==='BM11'?'vợ/chồng':id==='BM07'?'người đồng vay':'người hôn phối/đồng ký vay';
  return <>
    {supportsPartner(id) && (values.partner ? <div className="flex items-center gap-2 min-w-0">
      <div className="min-w-0 flex-1">
        <CustomerPicker customers={customers.filter(c=>c.Id!==customerId)} selectedCustomerId={Number(values.partnerId)||null}
          onSelectCustomer={next=>change('spouse',String(next??''))}
          placeholder={values.partnerName || 'Chọn '+label} ariaLabel={'Chọn '+label}/>
      </div>
      <button className="text-xs text-neg" type="button" aria-label={'Bỏ '+label} onClick={()=>change('spouse','')}>Bỏ</button>
    </div> : <button className="text-xs text-accent text-left" type="button" onClick={()=>change('spouse','manual')}>Thêm {label}</button>)}
  </>;
}
