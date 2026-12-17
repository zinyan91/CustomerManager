import type {FormProps} from './InputGroup';

export function BM11BankSection({fields,values,change,focus}:FormProps){
  const inputs=fields.filter(field=>field.section===12);
  if(!inputs.length)return null;
  const option=(id:string)=>{
    const field=inputs.find(f=>f.id===id);
    return field && <label key={id} className="inline-flex items-center gap-2 cursor-pointer min-h-8">
      <input type="checkbox" className="size-4 shrink-0 accent-accent" checked={values[id]==='X'}
        onFocus={()=>focus(id)} onChange={e=>change(id,e.target.checked?'X':'')}/>
      {field.label}{id==='372.3'?':':''}
    </label>;
  };
  const input='border border-line bg-surface px-2 h-9 focus:border-accent font-normal not-italic';
  return <section className="text-sm">
    <h2 className="text-center font-bold uppercase">Phần dành cho ngân hàng</h2>
    <label className="flex flex-wrap items-center justify-center gap-2 font-bold italic my-4">
      Ngày nhận đủ hồ sơ:
      <input className={input+' w-36 text-center'} placeholder="dd/mm/yyyy" autoComplete="off" value={values['363.0']??''}
        onFocus={()=>focus('363.0')} onChange={e=>change('363.0',e.target.value)}/>
    </label>
    <div className="overflow-x-auto">
      <table aria-label="Phần dành cho ngân hàng" className="w-full min-w-[58rem] border-collapse [&_th]:border [&_td]:border [&_th]:border-ink-muted [&_td]:border-ink-muted [&_th]:align-top [&_th]:pt-4 [&_td]:p-3">
        <tbody>
          <tr>
            <th scope="row" className="w-[28.4%] text-center">Nguồn khách hàng</th>
            <td><div className="flex flex-col items-start gap-1">{['366.0','367.0','368.0','369.0'].map(option)}</div></td>
          </tr>
          <tr>
            <th scope="row" className="text-center italic">Phương thức tiếp cận</th>
            <td className="whitespace-nowrap">
              <div className="flex items-center gap-4 mb-1">{['371.0','371.1','371.2'].map(option)}</div>
              <div className="flex items-center gap-4">
                {option('372.1')}{option('372.2')}
                <div className="flex items-center flex-1 gap-2">
                  {option('372.3')}
                  <input aria-label="Phương thức khác" className={input+' w-24 grow'} autoComplete="off" value={values['372.0']??''}
                    onFocus={()=>focus('372.0')} onChange={e=>change('372.0',e.target.value)}/>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>;
}
