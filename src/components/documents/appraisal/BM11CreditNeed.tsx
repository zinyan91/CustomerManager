import type {FormProps} from './InputGroup';

export function BM11CreditNeed({fields,values,change,focus}:FormProps){
  const inputs=fields.filter(f=>f.section===6);
  if(!inputs.length)return null;
  const field=(id:string)=>{
    const f=inputs.find(item=>item.id===id);
    if(!f)return null;
    return <label key={id} className="block min-w-0">
      <span className="block mb-1 font-medium text-ink-muted">{f.label}</span>
      <input className="w-full border border-line bg-surface h-9 px-3 focus:border-accent"
        autoComplete="off" value={values[id]??''} onFocus={()=>focus(id)} onChange={e=>change(id,e.target.value)}/>
    </label>;
  };
  const choices=(title:string,ids:string[],other:string,detail:string)=>{
    const detailField=inputs.find(f=>f.id===detail);
    const option=(id:string)=>{
      const f=inputs.find(item=>item.id===id);
      return f && <label key={id} className="flex items-center gap-2 min-h-9 whitespace-nowrap cursor-pointer">
        <input type="checkbox" className="size-4 accent-accent" checked={values[id]==='X'}
          onFocus={()=>focus(id)} onChange={e=>change(id,e.target.checked?'X':'')}/>{f.label}
      </label>;
    };
    return <fieldset className="min-w-0">
      <legend className="font-semibold mb-2">{title}</legend>
      <div className={ids.length===2?'flex flex-wrap items-center gap-x-6 gap-y-2':'grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3'}>
        {ids.map(option)}
        <div className="flex items-center gap-2 min-w-0 flex-1 sm:col-span-2 lg:col-span-3">
          {option(other)}
          <input aria-label={detailField?.label} autoComplete="off" className="min-w-24 w-full max-w-lg border border-line bg-surface h-9 px-3"
            value={values[detail]??''} onFocus={()=>focus(detail)} onChange={e=>change(detail,e.target.value)}/>
        </div>
      </div>
    </fieldset>;
  };
  return <section className="space-y-4">
    <h2 className="font-semibold text-accent">Nhu cầu cấp tín dụng</h2>
    <div className="grid sm:grid-cols-2 gap-3">{['203.0','204.0','205.0','205.1'].map(field)}</div>
    {choices('Hình thức cấp tín dụng',['206.1','206.2'],'206.3','206.0')}
    {choices('Phương thức cấp tín dụng',['207.1','207.2'],'207.3','207.0')}
    <div className="grid sm:grid-cols-3 gap-3">{['208.0','208.1','208.2'].map(field)}</div>
    {field('209.0')}
    {choices('Mục đích sử dụng vốn',['210.0','210.1','210.2','211.1','211.2','211.3'],'211.4','211.0')}
    {field('212.0')}
  </section>;
}
