import type {ReactNode} from 'react';
import type {FormProps} from './InputGroup';
import {BM06Loans} from './BM06Loans';
import {relationshipControls} from './bm06Controls';

function Line({label,children}:{label:string;children:ReactNode}){
  return <div className="grid md:grid-cols-[12rem_1fr] border-b last:border-b-0 border-line">
    <div className="bg-surface p-3 font-medium">{label}</div>
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2 min-w-0">{children}</div>
  </div>;
}

export function BM06Relationship(props:FormProps){
  const {has,active,check,input}=relationshipControls(props);
  if(!has('40.0')&&!has('91.0'))return null;
  return <section className="bm11-person min-w-0 text-sm space-y-3">
    <h2>Quan hệ tại Vietbank</h2>
    {has('40.0') && <>
      <div className="rounded-xl border border-line overflow-hidden">
        <Line label="Khách hàng">{check('40.0')}{check('40.1')}
          {(active('40.1')||props.values['40.2']) && <label>Từ {input('40.2','Thời điểm bắt đầu quan hệ','w-36')}</label>}
        </Line>
        <Line label="Quan hệ tín dụng">{check('42.0')}{check('42.1')}</Line>
      </div>
      <BM06Loans {...props}/>
      <div className="grid sm:grid-cols-2 gap-3">
        <label>Tổng hạn mức ban đầu{input('65.0','Tổng hạn mức ban đầu')}</label>
        <label>Tổng dư nợ/HM hiện tại{input('66.0','Tổng dư nợ/HM hiện tại')}</label>
      </div>
      <h3 className="font-semibold">Chất lượng tín dụng</h3>
      <div className="overflow-hidden border border-line rounded-xl">
        <Line label="Tình trạng hiện tại">
          {check('72.0')}
          <div className="flex flex-wrap items-center gap-2">
            {check('73.0')}
            {(active('73.0')||props.values['73.1']) && <>{input('73.1','Số ngày đang quá hạn','w-20',true)} ngày</>}
          </div>
        </Line>
        <Line label="Lịch sử trả nợ 12 tháng gần nhất">
          {check('75.0')}{check('76.0')}
          {(active('76.0')||[77,78,79].some(n=>active(n+'.0')||props.values[n+'.1'])) &&
            <div className="flex flex-wrap w-full gap-x-6 gap-y-2">
              {['1–5 ngày','6–10 ngày','Trên 10 ngày'].map((title,i)=>{
                const n=i+77;
                return <div key={n} className="flex items-center gap-2">
                  {check(n+'.0',title)}
                  {(active(n+'.0')||props.values[n+'.1']) && <>{input(n+'.1','Số kỳ '+title,'w-16',true)} / 12 kỳ</>}
                </div>;
              })}
            </div>}
        </Line>
        <Line label="Tuân thủ phê duyệt">{check('81.0')}{check('81.1')}</Line>
      </div>
    </>}
    {has('82.0') && <>
      {(active('81.1')||[82,83,84,85,86,87].some(n=>props.values[n+'.0'])) && <div className="grid sm:grid-cols-3 gap-3">
        {[82,85].map((start,i)=>['Nội dung chưa tuân thủ','Lý do','Biện pháp khắc phục'].map((label,j)=>
          <label key={start+j}>{label} {i+1}{input((start+j)+'.0',label+' '+(i+1))}</label>))}
      </div>}
      <label className="flex flex-wrap gap-3 items-center">TOI trong 12 tháng gần nhất{input('89.0','Biên độ sinh lời từ cho vay','w-48')}</label>
      <div className="overflow-hidden border border-line rounded-xl">
        <Line label="Sản phẩm, dịch vụ khác">{check('91.0')}{check('91.1')}</Line>
        {(active('91.1')||[92,93,94,95,97,99,101].some(n=>props.values[n+'.0'])) && <>
          {['Tiền gửi','Thẻ'].map((label,i)=><Line key={label} label={label}>
            <div className="grid sm:grid-cols-2 gap-3 w-full">
              <label>Loại {input((92+i*2)+'.0','Loại '+label)}</label>
              <label>Chi tiết {input((93+i*2)+'.0','Chi tiết '+label)}</label>
            </div>
          </Line>)}
          {['Bảo hiểm','Thanh toán quốc tế','Khác'].map((label,i)=><Line key={label} label={label}>{input((97+i*2)+'.0',label)}</Line>)}
        </>}
      </div>
    </>}
  </section>;
}
