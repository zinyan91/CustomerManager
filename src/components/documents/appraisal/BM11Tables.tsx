import {calculatedCell,displayMoney,quantityCell} from '../../../lib/appraisal/bm11Money';
import type {FormProps} from './InputGroup';

const groups:[string,string[],number,number][]=[
  ['Thu nhập hàng tháng',['Lương','Kinh doanh','Cho thuê tài sản','Khác','Tổng cộng'],64,71],
  ['Chi phí hàng tháng',['Sinh hoạt','Nợ phải trả','Tổng cộng'],79,82],
  ['Tài sản đang sở hữu',['Bất động sản','Động sản','Tiền gửi','Tài sản khác','Tổng cộng'],86,91]
];
const headings=['Diễn giải','Đơn giá','Số lượng/Diện tích','Thành tiền','Bên thụ hưởng'];
export const table='w-full border-collapse text-sm [&_th]:font-semibold [&_th]:p-3 [&_td]:border [&_th]:border [&_td]:border-line [&_th]:border-line [&_thead]:bg-surface';
export function Cell({id,form,amount=true}:{id:string;form:FormProps;amount?:boolean}) {
  const field=form.fields.find(f=>f.id===id);
  if(!field)return <td/>;
  const quantity=quantityCell(id);
  const raw=form.values[id]??'';
  const locked=calculatedCell(id);
  return <td className={locked?'bg-surface font-semibold':''}><input aria-label={field.label} autoComplete="off"
    inputMode={quantity?'decimal':id==='257.0'?'text':amount?'numeric':'text'} readOnly={locked}
    value={amount && !quantity?displayMoney(raw):raw}
    onChange={e=>{
      if(locked)return;
      const input=e.currentTarget;
      const text=input.value;
      if(quantity){
        if(/^\d*(?:[.,]\d*)?$/.test(text))form.change(id,text);
      } else if(amount){
        const negative=id==='257.0' && text.startsWith('-');
        if(!/^[\d.,\s]*$/.test(negative?text.slice(1):text))return;
        const right=text.slice(input.selectionStart??text.length).replace(/\D/g,'').length;
        const number=text.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
        form.change(id,(negative?'-':'')+number);
        requestAnimationFrame(()=>{
          if(document.activeElement!==input)return;
          let pos=input.value.length;
          for(let left=right;pos>0 && left>0;){
            if(/\d/.test(input.value[--pos]))left--;
          }
          input.setSelectionRange(pos,pos);
        });
      } else form.change(id,text);
    }}
    className={'w-full min-w-0 px-3 py-2.5 bg-transparent focus:bg-accent-soft focus:outline-2 focus:-outline-offset-2 focus:outline-accent '+(amount?'text-right tabular-nums':'')}/></td>;
}

export function FinancialTable(form:FormProps){
  if(!form.fields.some(f=>f.section===1))return null;
  const people=form.values.partner?['Người vay','Người hôn phối']:['Người vay'];
  return <div className="overflow-x-auto">
    <table className={table+' table-fixed min-w-[26rem]'}>
      <thead><tr><th className="text-left">Khoản mục</th>{people.map(name=><th key={name}>{name}</th>)}</tr></thead>
      {groups.map(([title,labels,first,second],index)=><tbody key={first}>
        <tr><th colSpan={people.length+1} className="text-left bg-accent-soft text-accent">{title}</th></tr>
        {labels.map((label,i)=><tr key={label} className={i===labels.length-1?'font-bold bg-surface':''}>
          <td className="px-3">{label}</td>
          {people.map((name,j)=><Cell key={name} form={form} id={String((j?second:first)+i)+'.0'}/>)}
        </tr>)}
        {index===0 && <tr><td className="px-3">Hình thức nhận</td>{people.map((name,j)=><td key={name}>
          <div className="flex flex-wrap gap-3 p-3">{['Tiền mặt','Chuyển khoản'].map((label,k)=>{
            const id=(j?'77.':'70.')+k;
            return <label key={id} className="flex items-center gap-2"><input type="checkbox" aria-label={label+' · '+name} className="accent-accent size-4" checked={form.values[id]==='X'} onChange={e=>form.change(id,e.target.checked?'X':'')}/>{label}</label>;
          })}</div>
        </td>)}</tr>}
      </tbody>)}
    </table>
  </div>;
}

export function FundUseTable(form:FormProps){
  if(!form.fields.some(f=>f.section===7))return null;
  return <div className="overflow-x-auto"><table className={table+' min-w-[46rem]'}>
    <caption className="text-left font-semibold pb-3">Chi tiết sử dụng vốn</caption>
    <thead><tr><th>STT</th>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{[221,227].map((start,i)=><tr key={start}>
      <td className="text-center">{i+1}</td>
      {headings.map((h,j)=><Cell key={h} form={form} id={(start+j)+'.0'} amount={j>0 && j<4}/>)}
    </tr>)}
    <tr className="font-bold bg-surface"><td className="p-3" colSpan={4}>TỔNG CỘNG</td><Cell form={form} id="233.0"/><td/></tr>
    </tbody>
  </table></div>;
}
