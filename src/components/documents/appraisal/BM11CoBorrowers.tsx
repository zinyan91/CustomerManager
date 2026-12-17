import type {FormProps} from './InputGroup';

const rows=[98,101,104,107,111,114,117,120,123,126,129];

export function BM11CoBorrowers({fields,values,change,focus}:FormProps) {
  const inputs=fields.filter(field=>field.section===2);
  if(!inputs.length)return null;
  return <section className="min-w-0">
    <h2 className="mb-3 font-semibold text-accent">Bên đồng ký vay, đồng trả nợ hoặc bảo lãnh</h2>
    <div className="bm11-people">
      {[0,1].map(person=><fieldset key={person} className="min-w-0">
        <legend className="w-full rounded-lg bg-accent-soft text-accent font-semibold px-3 py-2 mb-3">Người {person+1}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rows.map(row=>{
            const group=inputs.filter(field=>parseInt(field.id)===row+person);
            if(row===104 || row===120){
              const title=row===104?'Giới tính':'Tình trạng hôn nhân';
              return <div key={row} role="group" aria-label={title} className={row===120?'sm:col-span-2':''}>
                <div className="text-xs font-medium text-ink-muted mb-1">{title}</div>
                <div className="flex flex-nowrap items-center gap-x-3 min-h-9 overflow-x-auto">
                  {group.map(field=><label key={field.id} className="inline-flex shrink-0 items-center gap-1.5 text-[13px] whitespace-nowrap cursor-pointer">
                    <input className="size-4 accent-accent" type="checkbox" checked={values[field.id]==='X'}
                      onFocus={()=>focus(field.id)} onChange={e=>change(field.id,e.target.checked?'X':'')}/>
                    {field.label.split(' · ')[0]}
                  </label>)}
                </div>
              </div>;
            }
            return group.map(field=><label key={field.id} className={[114,117,129].includes(row)?'sm:col-span-2':''}>
              <span className="block mb-1 font-medium text-ink-muted">{field.label.replace(/ [12]$/,'')}</span>
              <input className="w-full border border-line bg-surface px-3 h-9 focus:border-accent" autoComplete="off"
                value={values[field.id]??''} onFocus={()=>focus(field.id)} onChange={e=>change(field.id,e.target.value)}/>
            </label>);
          })}
        </div>
      </fieldset>)}
    </div>
  </section>;
}
