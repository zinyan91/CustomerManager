import { dateField, unitField, notice } from '../../../lib/appraisal/submission';
import { InputGroup, type FormProps } from './InputGroup';

const control = 'block w-full rounded-xl p-2.5 border border-line bg-surface text-xs mt-1';
export function Submission({id,...props}:FormProps & {id:string}) {
  const {fields,values,change,focus} = props;
  const unit = unitField(id);
  const date = dateField(id);
  const extra = fields.filter(f=>f.section===0 && f.id!==unit && f.id!==date && !['Ngày','Tháng','Năm','Ngày lập','Ngày trình'].includes(f.label));
  return <>
    {fields.some(f=>f.id===unit) && <fieldset className="min-w-0 border-l-2 border-accent/40 pl-3.5">
      <legend className="mb-2 text-xs font-bold text-accent">{notice(id)?'Thông tin thông báo':id==='BM11'?'Giấy đề nghị':'Trình hồ sơ'}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <label>Đơn vị trình<input className={control} value={values.unit??''} onFocus={()=>focus(unit)}
          onChange={e=>change('unit',e.target.value)}/></label>
        {id!=='BM11' && <label>{notice(id)?'Ngày thông báo':'Ngày trình'}<input className={control} type="date" value={values.date??''} onFocus={()=>focus(date)}
          onChange={e=>change('date',e.target.value)}/></label>}
      </div>
    </fieldset>}
    <InputGroup {...props} fields={extra} section={0} title={notice(id)?'Số và nơi lập':'Thông tin tờ trình'} columns={2}/>
  </>;
}
