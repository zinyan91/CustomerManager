import {Cell} from './BM11Tables';
import type {FormProps} from './InputGroup';

export function BM11Business(form:FormProps){
  const {fields,values,change}=form;
  const inputs=fields.filter(f=>f.section===8);
  if(!inputs.length)return null;
  const label=(id:string)=>inputs.find(f=>f.id===id)!.label;
  const text=(id:string)=><input className="w-full min-w-0 px-2 py-2 bg-transparent focus:bg-accent-soft"
    autoComplete="off" aria-label={label(id)} value={values[id]??''} onChange={e=>change(id,e.target.value)}/>;
  const row=(id:string,unit='')=><tr key={id}>
    <th scope="row">{label(id)}</th>
    <td colSpan={3}><div className="flex items-center pr-3">{text(id)}{unit}</div></td>
  </tr>;
  const choices=(title:string,ids:string[])=><tr>
    <th scope="row">{title}</th>
    <td colSpan={3}><div className="grid grid-cols-3 items-center gap-2 px-2">
      {ids.map(id=><div key={id} className="flex items-center">
        <label className="flex items-center gap-2 py-2 cursor-pointer whitespace-nowrap">
          <input type="checkbox" className="size-4 accent-accent" checked={values[id]==='X'} onChange={e=>change(id,e.target.checked?'X':'')}/>{label(id)}
        </label>
        {id==='238.3' && text('238.0')}
      </div>)}
    </div></td>
  </tr>;
  const amount=(id:string)=><tr key={id} className={id==='261.0'?'bg-surface font-semibold':''}>
    <th scope="row">{label(id)}</th><Cell form={form} id={id}/><td colSpan={2} className="pl-3">đồng</td>
  </tr>;
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[58rem] table-fixed text-sm border-collapse [&_th]:border [&_td]:border [&_th]:border-line [&_td]:border-line [&_th]:text-left [&_th]:font-medium [&_th]:p-2">
      <caption className="font-semibold text-left mb-3">8. Phương án sử dụng khoản tín dụng phục vụ hoạt động Kinh doanh</caption>
      <colgroup><col className="w-[29%]"/><col className="w-[25%]"/><col className="w-[17%]"/><col className="w-[29%]"/></colgroup>
      <tbody>
        {row('237.0')}
        {choices('Loại hình hoạt động',['238.1','238.2','238.3'])}
        <tr><th scope="row">Số GCNĐKKD/GPKD (nếu có)</th><td>{text('239.0')}</td>
          <td colSpan={2}><div className="grid grid-cols-2">
            {['239.1','239.2'].map(id=><label className="flex items-center whitespace-nowrap pl-2" key={id}>{label(id)}{text(id)}</label>)}
          </div></td></tr>
        {['240.0','241.0','242.0'].map(id=>row(id))}
        {row('243.0','năm')}{row('244.0','người')}{row('245.0')}{row('246.0')}
        <tr className="bg-accent-soft text-accent"><th colSpan={4}>Nguồn đầu ra</th></tr>
        {row('248.0')}
        {choices('Cách thức tiêu thụ',['249.0','249.1','249.2'])}
        {choices('Thị trường',['250.0','250.1','250.2'])}
        <tr><th scope="row">{label('251.0')}</th><Cell form={form} id="251.0"/>
          <th scope="row">{label('251.1')}</th><Cell form={form} id="251.1"/></tr>
        {['252.0','253.0','254.0','255.0','256.0','257.0'].map(amount)}
        <tr className="bg-accent-soft text-accent"><th colSpan={4}>Hiệu quả của phương án vay vốn</th></tr>
        {['259.0','260.0','261.0'].map(amount)}
        {row('262.0')}
      </tbody>
    </table>
  </div>;
}
