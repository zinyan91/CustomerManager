import {BM06Person} from './BM06Person';
import {useId} from 'react';
import {partnerField} from '../../../lib/appraisal/partner';
import {InputGroup,type FormProps} from './InputGroup';

export function ReportPeople({form,...props}:FormProps & {form:string}){
  const group=useId();
  const fields=props.fields.filter(f=>f.section===1);
  if(!fields.length)return null;
  const status=fields.filter(f=>f.check && /^(30|31)\./.test(f.id));
  const rest=fields.filter(f=>!status.includes(f));
  const titles=form==='BM07'?['Người vay','Người đồng vay']:['Người vay','Người hôn phối'];
  const people=titles.map((title,i)=>({title,fields:rest.filter(f=>Boolean(partnerField(form,f.id))===Boolean(i))})).filter(p=>p.fields.length);
  return <>
    <div className={people.length>1?'grid grid-cols-1 xl:grid-cols-2 gap-5':'min-w-0'}>
      {people.map(person=><section key={person.title} className="bm11-person bm11-fields min-w-0">
        <h2 className="mb-3">{person.title}</h2>
        {form==='BM06'?<BM06Person {...props} fields={person.fields}/>:<InputGroup {...props} fields={person.fields} section={1} title="" columns={2}/>}
      </section>)}
    </div>
    {status.length>0 && <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
      <legend className="font-semibold mb-2">Tình trạng hôn nhân</legend>
      {status.map(f=><label key={f.id} className="inline-flex items-center gap-2 cursor-pointer">
        <input type="radio" name={group} checked={props.values[f.id]==='X'} className="accent-accent" onChange={()=>props.change(f.id,'X')}/>{f.label}
      </label>)}
    </fieldset>}
  </>;
}
