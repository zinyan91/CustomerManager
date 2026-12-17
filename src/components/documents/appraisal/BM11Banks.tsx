import {Plus,Trash2} from 'lucide-react';
import {Button} from '../../ui/Button';
import {useId} from 'react';
import {BANK_LIST} from '../../../lib/documentOptions';
import {bankCount,bankRows,bankTotals} from '../../../lib/appraisal/bm11Banks';
import {displayMoney} from '../../../lib/appraisal/bm11Money';
import {Cell,table} from './BM11Tables';
import type {FormProps} from './InputGroup';

const headers=['KH','Vợ/chồng','Hình thức cấp','Tín chấp','Bằng tài sản','Tên TCTD','Mức cấp (trđ)','Dư nợ (trđ)','Ngày đáo hạn'];
const widths=[48,84,138,74,88,168,124,124,120];

export function BM11Banks(form:FormProps) {
  const list=useId();
  const {fields,values,change}=form;
  if(!fields.some(f=>f.section===3))return null;
  const count=bankCount(values);
  const columns=headers.map((title,i)=>({title,i})).filter(({i})=>i!==1 || values.partner);
  const totalRow=(label:string,person?:0|1)=><tr className={person===undefined?'bg-accent-soft text-accent font-bold':'bg-surface font-semibold'}>
    <td colSpan={columns.length-2} className="px-3 py-2.5">{label}</td>
    {bankTotals(values,person).map((value,i)=><td key={i} className="text-right tabular-nums px-3">{displayMoney(value)}</td>)}
    <td colSpan={2}/>
  </tr>;
  return <section className="min-w-0">
    <div className="flex items-center justify-between mb-3 gap-2">
      <h2 className="font-semibold">Quan hệ với ngân hàng</h2>
      <Button variant="secondary" leftIcon={<Plus size={16}/>} disabled={count>=bankRows.length} onClick={()=>change('bankRows','add')}>Thêm TCTD</Button>
    </div>
    <div className="overflow-x-auto">
    <datalist id={list}>{BANK_LIST.map(name=><option key={name} value={name}/>)}</datalist>
    <datalist id={list+'-credit'}><option value="HMTD"/><option value="Từng lần"/></datalist>
    <table aria-label="Quan hệ với ngân hàng" className={table}>
      <thead><tr><th>STT</th>{columns.map(({title,i})=><th key={i} style={{minWidth:widths[i]}}>{title}</th>)}<th aria-label="Thao tác"/></tr></thead>
      <tbody>{bankRows.slice(0,count).map((start,index)=><tr key={start}>
        <td className="text-center">{index+1}</td>
        {columns.map(({i})=>{
          const id=(start+i)+'.0';
          const field=fields.find(f=>f.id===id)!;
          if(i===6 || i===7)return <Cell key={id} id={id} form={form}/>;
          return <td key={id} className="text-center">{field.check?
            <input className="size-4 accent-accent cursor-pointer" type="checkbox" aria-label={field.label} checked={values[id]==='X'} onChange={e=>change(id,e.target.checked?'X':'')}/>:
            <input className="w-full min-w-0 px-2 py-2.5 bg-transparent focus:bg-accent-soft" aria-label={field.label}
              list={i===5?list:i===2?list+'-credit':undefined} autoComplete="off"
              value={values[id]??''} onChange={e=>change(id,e.target.value)}/>}</td>;
        })}
        <td><Button variant="ghost" className="text-neg!" aria-label={'Xóa TCTD '+(index+1)}
          onClick={()=>change('bankRows',String(index))}><Trash2 size={16}/></Button></td>
      </tr>)}</tbody>
      <tfoot>
        {values.partner && totalRow('Người vay',0)}
        {values.partner && totalRow('Người hôn phối',1)}
        {totalRow('TỔNG CỘNG')}
      </tfoot>
    </table>
    </div>
  </section>;
}
