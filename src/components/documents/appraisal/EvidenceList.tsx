import { InputGroup, type FormProps } from './InputGroup';

export function EvidenceList(props:FormProps) {
  const {fields,focus,change,values}=props;
  const rows=fields.filter(f=>f.section===14 && f.check);
  if (!rows.length) return null;
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[28rem] text-xs">
      <caption className="text-left font-semibold pb-2">Phụ lục 2 · Danh mục hồ sơ</caption>
      <thead><tr>{['Tên chứng từ','Bản chính','Bản sao y','Bản photo/Hình chụp'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead>
      <tbody>{rows.filter((_,i)=>i%3===0).map((first,i)=><tr className="border-t border-line" key={first.id}>
        <td className="py-2 pr-3">{first.label.split(' · ')[0]}</td>
        {rows.slice(i*3,i*3+3).map(f=><td key={f.id} className="text-center">
          <input type="checkbox" aria-label={f.label} className="accent-accent" checked={values[f.id]==='X'}
            onFocus={()=>focus(f.id)} onChange={e=>change(f.id,e.target.checked?'X':'')}/>
        </td>)}
      </tr>)}</tbody>
    </table>
    <InputGroup {...props} fields={fields.filter(f=>!f.check)} section={14} title="Chứng từ khác" columns={1}/>
  </div>;
}
