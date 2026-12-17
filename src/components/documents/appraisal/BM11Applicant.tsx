import type {FormProps} from './InputGroup';
import './bm11Applicant.css';

const blocks=[
  {title:'Thông tin cá nhân',layout:'identity',rows:[[8,9],[11,12],[14,15],[17,18],[21,23],[22,24],[32,34]]},
  {title:'Địa chỉ và liên hệ',layout:'contact',rows:[[26,27],[29,30],[36,37],[39,40],[42,43]]},
  {title:'Công việc',layout:'work',rows:[[45,46],[48,49],[52,56],[58,59],[61,62]]}
];
const choiceTitles:Record<number,string>={14:'Giới tính',15:'Giới tính',32:'Tình trạng hôn nhân',34:'Tình trạng hôn nhân',45:'Nghề nghiệp'};
const shortLabel=(label:string)=>label.replace(/(?: ·)? (?:khách hàng|vợ\/chồng|KH)$/i,'');

export function BM11Applicant({fields,values,change}:FormProps){
  const inputs=fields.filter(f=>f.section===1);
  if (!inputs.length) return null;
  return <div className="bm11-people">
    {(values.partner?['Người vay','Người hôn phối']:['Người vay']).map((person,i)=><section key={person} className="bm11-person min-w-0 space-y-4">
      <h2 className="bg-accent-soft text-accent px-3 py-2 rounded-lg font-semibold">{person}</h2>
      {blocks.map(({title,layout,rows})=><fieldset key={layout} className="min-w-0">
        <legend className="font-semibold mb-2">{title}</legend>
        <div className={'bm11-fields '+layout}>
          {rows.map(pair=>{
            const n=pair[i];
            const group=inputs.filter(f=>parseInt(f.id)===n || (n===32 && f.id==='33.0'));
            const field=group[0];
            if(!field)return null;
            return field.check?<div key={n} role="group" aria-label={choiceTitles[n]}>
              <div className="text-xs font-medium text-ink-muted mb-1">{choiceTitles[n]}</div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-h-9">
                {group.map(f=><label key={f.id} className="inline-flex whitespace-nowrap items-center gap-1.5 cursor-pointer text-[13px]">
                  <input type="checkbox" className="size-4 accent-accent" checked={values[f.id]==='X'} onChange={e=>change(f.id,e.target.checked?'X':'')}/>{shortLabel(f.label)}
                </label>)}
              </div>
            </div>:<label key={n} className="min-w-0">
              <span className="block font-medium text-ink-muted mb-1">{shortLabel(field.label)}</span>
              <input className="w-full border border-line bg-surface px-3 h-9 focus:border-accent" autoComplete="off" value={values[field.id]??''} onChange={e=>change(field.id,e.target.value)}/>
            </label>;
          })}
        </div>
      </fieldset>)}
    </section>)}
  </div>;
}
