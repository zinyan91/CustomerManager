import type {FormProps} from './InputGroup';

const rows=[
  [['12.0','13.0'],['15.0','16.0'],['27.0','28.0']],
  [['18.0','19.0'],['18.1','19.1'],['33.0']],
  [['21.0','22.0'],['24.0','25.0']]
];

export function BM06Person({fields,values,change,focus}:FormProps){
  const byId=new Map(fields.map(field=>[field.id,field]));
  return <div className="@container space-y-2.5">
    {rows.map((row,index)=>{
      const inputs=row.flatMap(keys=>keys.flatMap(key=>byId.get(key)??[]));
      if(!inputs.length)return null;
      const layout=inputs.length===3?'@min-[28rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.15fr)]':
        inputs.length===2?'@min-[28rem]:grid-cols-2':'';
      return <div key={index} className={'grid grid-cols-1 gap-2.5 '+layout}>
        {inputs.map(({id,label})=><label key={id} className="min-w-0">
          <span className="block mb-1 font-semibold">{label.replace(/ người (vay|hôn phối)$/,'')}</span>
          <input aria-label={label} autoComplete="off" className="block w-full min-w-0 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm"
            value={values[id]??''} onFocus={()=>focus(id)} onChange={event=>change(id,event.target.value)}/>
        </label>)}
      </div>;
    })}
  </div>;
}
