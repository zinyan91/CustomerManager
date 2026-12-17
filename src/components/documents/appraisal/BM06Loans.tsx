import { loansFrom, newLoan, type Loan } from '../../../lib/appraisal/bm06';
import type { FormProps } from './InputGroup';
import { Button } from '../../ui/Button';

const control = 'w-full min-w-0 rounded-xl p-2 border border-line/70 bg-surface text-xs';

export function BM06Loans({values,change,focus}: FormProps) {
  const rows = loansFrom(values.loans);
  const save = (next: Loan[]) => change('loans',JSON.stringify(next));
  return <fieldset className="min-w-0 space-y-2 border-l-2 border-accent/40 pl-3.5" onFocus={() => focus('loans')}>
    <legend className="text-xs font-bold text-accent">Khoản cấp tín dụng</legend>
    <datalist id="bm06-loans">{['HMVV','Vay ngắn hạn','Vay trung hạn','Vay dài hạn','Thẻ tín dụng'].map(type => <option key={type}>{type}</option>)}</datalist>
    {rows.map((row,i) => {
      const update = (key: keyof Loan,value: string) => save(rows.map((r,j) => j===i ? {...r,[key]:value} : r));
      return <div key={i} className="grid grid-cols-2 gap-2 border-b border-line pb-2 text-xs">
        <label>Khoản {i+1}<input list="bm06-loans" className={control} value={row.kind} onChange={e=>update('kind',e.target.value)}/></label>
        <label>Loại tiền<select className={control} value={row.currency} onChange={e=>update('currency',e.target.value)}><option>VND</option><option>USD</option></select></label>
        <label>Mức cấp ban đầu<input className={control} value={row.limit} onChange={e=>update('limit',e.target.value)}/></label>
        <label>Dư nợ/HM hiện tại<input className={control} value={row.balance} onChange={e=>update('balance',e.target.value)}/></label>
        <button type="button" className="justify-self-start text-neg" onClick={()=>save(rows.filter((_,j)=>i!==j))}>Xóa khoản {i+1}</button>
      </div>;
    })}
    <Button variant="secondary" onClick={()=>save([...rows,newLoan()])}>Thêm khoản cấp tín dụng</Button>
    <label className="block text-xs">Tổng hạn mức · Loại tiền<select className={control} value={values['64.0']??''}
      onFocus={()=>focus('64.0')} onChange={e=>change('64.0',e.target.value)}>
      <option value="">—</option><option>VND</option><option>USD</option>
    </select></label>
  </fieldset>;
}
