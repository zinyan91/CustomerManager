import {useId} from 'react';
import type {Customer} from '../../../types';
import {Plus,Trash2} from 'lucide-react';
import {useProposalAssets} from '../../../hooks/useProposalAssets';
import {assetKeys,assetRows,assetTotal,crmAsset,addAsset} from '../../../lib/appraisal/bm11Assets';
import {editBM11} from '../../../lib/appraisal/bm11';
import {displayMoney} from '../../../lib/appraisal/bm11Money';
import type {FormValues} from '../../../types/appraisal';
import {Button} from '../../ui/Button';
import type {FormProps} from './InputGroup';

export function BM11Assets({customer,fields,values,change}:FormProps & {customer?:Customer}){
  const group=useId();
  const customerId=customer?.Id;
  const {items,loading,error,retry}=useProposalAssets(customer,values.assets,change);
  const rows=assetRows(values);
  const label=(id:string)=>fields.find(f=>f.id===id)!.label;
  const save=(next:FormValues[])=>change('assets',JSON.stringify(next.length?next:[{}]));
  const available=items.filter(item=>!rows.some(row=>row.crmId===String(item.Id)));
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2 items-center">
      {customerId!=null && !error && <select aria-label="Chọn TSBĐ từ CRM" value="" disabled={!available.length}
        className="max-w-full sm:max-w-lg rounded-lg border border-line bg-panel p-2 text-sm" onChange={e=>{
          const item=available.find(a=>String(a.Id)===e.target.value);
          if(item)save(addAsset(rows,crmAsset(item,customer?.FullName)));
        }}>
        <option value="" disabled>{loading?'Đang tải…':available.length?'Chọn TSBĐ từ CRM':items.length?'Đã chọn hết TSBĐ':'Không có TSBĐ trong CRM'}</option>
        {available.map(a=><option key={a.Id} value={a.Id}>{[a.AssetCode,crmAsset(a)['269.0'],displayMoney(crmAsset(a).amount)].filter(Boolean).join(' · ') || a.Id}</option>)}
      </select>}
      {error && <div role="alert" className="text-neg">{error} <Button onClick={retry}>Thử lại</Button></div>}
      <Button variant="secondary" leftIcon={<Plus size={16}/>} onClick={()=>save([...rows,{}])}>Thêm tài sản</Button>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[62rem] text-sm border-collapse table-fixed [&_th]:border [&_td]:border [&_th]:border-line [&_td]:border-line [&_th]:p-2">
        <caption className="text-left font-semibold mb-3">9. Tài sản bảo đảm (TSBĐ)</caption>
        <colgroup>{[24,16,14,14,14,14,4].map((w,i)=><col key={i} style={{width:w+'%'}}/>)}</colgroup>
        <thead className="bg-surface"><tr>{assetKeys.slice(0,4).map(id=><th key={id} scope="col">{label(id)}</th>)}
          <th scope="col">Tài sản hiện có đang bảo đảm cho nghĩa vụ nào không?</th>
          <th scope="col">Giá trị thẩm định (đồng)</th><th aria-label="Thao tác"/></tr></thead>
        <tbody>{rows.map((row,i)=>{
          const update=(key:string,value:string)=>save(rows.map((r,n)=>n===i?editBM11(r,key,value):r));
          return <tr key={i}>
            {assetKeys.slice(0,4).map(id=><td key={id}><textarea rows={3} className="w-full block bg-transparent resize-y p-2 focus:bg-accent-soft"
              aria-label={label(id)+' '+(i+1)} value={row[id]??''} onChange={e=>update(id,e.target.value)}/></td>)}
            <td className="px-2">{assetKeys.slice(4).map(id=><label key={id} className="flex items-center gap-2 py-1 cursor-pointer">
              <input type="radio" name={group+"-"+i} className="size-4 accent-accent" checked={row[id]==='X'} onChange={()=>update(id,'X')}/>{label(id)}
            </label>)}</td>
            <td><input inputMode="numeric" className="w-full p-2 text-right tabular-nums bg-transparent focus:bg-accent-soft"
              aria-label={'Giá trị thẩm định '+(i+1)} value={displayMoney(row.amount??'')} onChange={e=>update('amount',e.target.value.replace(/\D/g,''))}/></td>
            <td className="text-center"><button type="button" className="p-2 hover:text-neg cursor-pointer" aria-label={'Xóa tài sản '+(i+1)}
              onClick={()=>save(rows.filter((_,n)=>n!==i))}><Trash2 size={16}/></button></td>
          </tr>;
        })}</tbody>
        <tfoot className="font-semibold bg-surface"><tr><th scope="row" colSpan={5}>TỔNG CỘNG</th><td className="p-2 text-right tabular-nums">{assetTotal(rows)}</td><td/></tr></tfoot>
      </table>
    </div>
  </div>;
}
