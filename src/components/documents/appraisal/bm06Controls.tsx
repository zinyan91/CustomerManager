import type {FormProps} from './InputGroup';

export const control='min-w-0 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm';
export function relationshipControls({fields,values,change,focus}:FormProps){
  const has=(id:string)=>fields.some(f=>f.id===id);
  const active=(id:string)=>values[id]==='X';
  function check(id:string,title?:string){
    const f=fields.find(f=>f.id===id);
    if(!f)return null;
    return <label key={id} className="inline-flex items-center gap-2 cursor-pointer">
      <input type="checkbox" className="size-4 shrink-0 accent-accent" checked={active(id)}
        onFocus={()=>focus(id)} onChange={e=>change(id,e.target.checked?'X':'')}/>{title??f.label}
    </label>;
  }
  function input(id:string,label:string,width='w-full',numeric=false){
    return <input className={control+' '+width} aria-label={label} inputMode={numeric?'numeric':'text'}
      value={values[id]??''} onFocus={()=>focus(id)} onChange={e=>{
        const value=e.target.value;
        if(numeric && !/^\d*$/.test(value))return;
        if(numeric && id!=='73.1' && Number(value)>12)return;
        change(id,value);
      }}/>;
  }
  return {has,check,active,input};
}
