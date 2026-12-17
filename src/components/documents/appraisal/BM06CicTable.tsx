import {Plus,Trash2} from 'lucide-react';
import {BANK_LIST} from '../../../lib/documentOptions';
import {cicCount,cicKey} from '../../../lib/appraisal/bm06CicRows';
import {displayMoney} from '../../../lib/appraisal/bm11Money';
import {Button} from '../../ui/Button';
import {table} from './BM11Tables';
import type {FormProps} from './InputGroup';

const titles=['TCTD','Ngắn hạn','TDH','Khác','Tổng','Nhóm nợ'];
const cell='w-full min-w-0 px-2 py-2.5 bg-transparent focus:bg-accent-soft';
export function BM06CicTable({values,change,focus,start,title}:FormProps & {start:number;title:string}){
  const count=cicCount(values,start);
  const rows=start+'.rows';
  return <>
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold">Dư nợ hiện tại</h3>
      <Button variant="secondary" leftIcon={<Plus size={16}/>} onClick={()=>change(rows,'add')}>Thêm TCTD</Button>
    </div>
    <div className="overflow-x-auto">
      <table className={table+' min-w-[48rem]'} aria-label={'Dư nợ '+title}>
        <thead><tr><th>STT</th>{titles.map(t=><th key={t}>{t}</th>)}<th aria-label="Thao tác"/></tr></thead>
        <tbody>{Array.from({length:count},(_,r)=><tr key={r}>
          <td className="text-center">{r+1}</td>
          {titles.map((label,c)=>{
            const id=cicKey(start,r,c);
            const value=values[id]??'';
            const name='TCTD '+(r+1);
            if(c===0)return <td key={id}><select aria-label={name} value={value} className={cell+' min-w-40'}
              onFocus={()=>focus(id)} onChange={e=>change(id,e.target.value)}>
              <option value="">Chọn TCTD</option>
              {value&&!BANK_LIST.some(bank=>bank===value)&&<option value={value}>{value}</option>}
              {BANK_LIST.map(bank=><option key={bank} value={bank}>{bank}</option>)}
            </select></td>;
            const amount=c<5;
            return <td key={id}><input aria-label={name+' · '+label} className={cell+' text-right tabular-nums min-w-24'}
              inputMode={amount?'numeric':'text'} readOnly={c===4} value={amount?displayMoney(value):value}
              onFocus={()=>focus(id)} onChange={e=>change(id,e.target.value)}/></td>;
          })}
          <td><Button variant="ghost" className="text-neg!" aria-label={'Xóa TCTD '+(r+1)}
            onClick={()=>change(rows,String(r))}><Trash2 size={16}/></Button></td>
        </tr>)}</tbody>
        <tfoot><tr className="bg-accent-soft text-accent font-bold">
          <td colSpan={2} className="px-3 py-2.5">TỔNG CỘNG</td>
          {titles.slice(1).map((label,i)=>{
            const id=start+15+i+'.0';
            return <td key={id}><input aria-label={'Tổng · '+label} className={cell+' text-right tabular-nums'}
              readOnly={i<4} value={values[id]??''} onFocus={()=>focus(id)} onChange={e=>change(id,e.target.value)}/></td>;
          })}
          <td/>
        </tr></tfoot>
      </table>
    </div>
  </>;
}
