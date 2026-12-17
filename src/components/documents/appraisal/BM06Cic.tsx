import {BM06CicTable} from './BM06CicTable';
import type {FormProps} from './InputGroup';
import {relationshipControls} from './bm06Controls';

const history=['Nợ chú ý trong 12 tháng gần nhất','Nợ xấu trong 36 tháng gần nhất','Nợ bán VAMC'];

export function BM06Cic(props:FormProps & {section:4|5}){
  const {values,section}=props;
  const {has,check,active,input}=relationshipControls(props);
  const start=section===4?114:156;
  const key=(offset:number)=>start+offset+'.0';
  const title=section===4?'CIC người vay':'CIC người hôn phối';
  if(!has(key(-11))&&!has(key(0)))return null;
  return <section aria-label={title} className="bm11-person space-y-3 min-w-0 text-sm">
    <h2>{title}</h2>
    {has(key(-11)) && <div className="flex items-center flex-wrap gap-4">
      <label className="flex-1 min-w-48">Họ tên{input(key(-11),'Họ tên '+title)}</label>
      {check(key(-10))}{check(start-10+'.1')}
      <label>Ngày tra cứu CIC{input(key(-9),'Ngày tra cứu '+title,'block w-40')}</label>
    </div>}
    {has(key(0)) && <>
      <BM06CicTable {...props} title={title} start={start}/>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
        <legend className="mb-2 font-semibold">Nhóm nợ hiện tại</legend>
        {[key(21),start+21+'.1',start+21+'.2',key(22),start+22+'.1'].map(id=>check(id))}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Lịch sử tín dụng</legend>
        {check(key(24))}
        {history.map((label,i)=>{
          const id=key(25+i);
          const detail=start+25+i+'.1';
          return <div key={id} className="grid items-center gap-2 md:grid-cols-[20rem_1fr]">
            {check(id,label)}
            {(active(id)||values[detail]) && input(detail,'Chi tiết '+label)}
          </div>;
        })}
      </fieldset>
      <label className="block">Nhận xét{input(key(29),'Nhận xét '+title)}</label>
    </>}
  </section>;
}
