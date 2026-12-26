import { allSections, columns, guaranteeFields, isAmount, rowsFor, statuses, type Bm02Options, type Table, type Section } from '../../../lib/bm02';
import { formatMoneyInput } from '../../../lib/utils';
import { moneyTextToWords } from '../../../lib/numberToWords';
import { BANK_LIST } from '../../../lib/documentOptions';

const input = 'mt-1 block w-full rounded-lg border border-line bg-surface p-2 text-sm text-ink focus:border-accent';
const grid = 'grid gap-2 sm:grid-cols-2';
type Props = { s: Bm02Options; patch: (change: Partial<Bm02Options>) => void };

function Rows({s,patch,id}: Props & {id: Table}) {
  const rows = rowsFor(s,id);
  const save = (next: string[][]) => patch({tables:{...s.tables,[id]:next}});
  return <div className="space-y-3">
    {rows.map((values,i) => <fieldset key={i} className={grid}>
      {rows.length > 1 && <legend className="mb-2 font-semibold">Dòng {i+1}</legend>}
      {columns[id].map((label,j) => {
        if (id === 'payment' && j >= 5 && (s.sections ?? allSections).includes('loan') && s.method === 'cash') return null;
        const change = (value: string) => {
          const updated = [...values];
          updated[j] = isAmount(id,j) ? formatMoneyInput(value) : value;
          save(rows.map((r,n) => n === i ? updated : r));
        };
        return <label key={label}>{label}
          {label === 'Trạng thái' ? <select className={input} value={values[j] ?? ''} onChange={e=>change(e.target.value)}>
            <option value="">Chọn trạng thái</option>
            {statuses.map(v=><option key={v}>{v}</option>)}
          </select> : <input className={input} value={values[j] ?? ''}
            placeholder={id === 'payment' && i === 0 ? [rows.length === 1 ? s.amount : undefined, s.benAccNo, s.benAccOwner, s.benBank][j-4] : undefined}
            onChange={e=>change(e.target.value)}/>}
        </label>;
      })}
      {rows.length > 1 && <button type="button" className="justify-self-start text-neg" onClick={()=>save(rows.filter((_,n)=>n!==i))}>Xóa dòng {i+1}</button>}
    </fieldset>)}
    <button type="button" className="font-semibold text-accent" onClick={()=>save([...rows,[]])}>Thêm dòng</button>
  </div>;
}

function detailField({s,patch}: Props) {
  return  (k: string,label: string,options?: string[]) => {
    const value = s.details?.[k] ?? '';
    const set = (v: string)=>patch({details:{...s.details,[k]:v}});
    return <label className="block">{label}
      {options ? <select className={input} value={value} onChange={e=>set(e.target.value)}>
        <option value="">Chưa chọn</option>{options.map(v=><option key={v}>{v}</option>)}
      </select> : <input className={input} value={value} onChange={e=>set(e.target.value)}/>}
    </label>;
  };
}

function LoanFields({s,patch}: Props) {
  const field = detailField({s,patch});
  const method = s.method ?? 'transfer';
  return <>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-2 font-semibold">Phương thức giải ngân</legend>
        {(['transfer','cash'] as const).map(m=><label key={m} className="flex items-center gap-2">
          <input type="radio" name="bm02-method" checked={m===method} onChange={()=>patch({method:m})}/>
          {m==='transfer' ? 'Chuyển khoản' : 'Tiền mặt'}
        </label>)}
      </fieldset>
      <div className={grid}>
        {method === 'cash' ? <>
          <label>Họ tên bên nhận tiền<input className={input} value={s.cashName ?? ''} onChange={e=>patch({cashName:e.target.value})}/></label>
          <label>CCCD/CC/Hộ chiếu<input className={input} value={s.cashId ?? ''} onChange={e=>patch({cashId:e.target.value})}/></label>
        </> : <>
          <label>Số tài khoản thụ hưởng<input className={input} value={s.benAccNo ?? ''} onChange={e=>patch({benAccNo:e.target.value})}/></label>
          <label>Chủ tài khoản thụ hưởng<input className={input} value={s.benAccOwner ?? ''} onChange={e=>patch({benAccOwner:e.target.value})}/></label>
          <label>Ngân hàng thụ hưởng<input list="bm02-bank-options" className={input} value={s.benBank ?? ''} onChange={e=>patch({benBank:e.target.value})}/></label>
          <datalist id="bm02-bank-options">{BANK_LIST.map(b=><option key={b} value={b}/>)}</datalist>
        </>}
        {field('purposeCode','Mã mục đích')}{field('term','Thời hạn vay')}
      </div>
      <label className="block">Lãi suất, chương trình áp dụng và tình hình thực hiện điều kiện
        <textarea rows={5} className={input} value={s.rateText ?? ''} onChange={e=>patch({rateText:e.target.value})}/>
      </label>
      {field('fees','Phí trả nợ trước hạn và phí khác')}
      <details>
        <summary className="cursor-pointer py-2 font-semibold">Phương thức trả nợ</summary>
        {['Gốc','Lãi'].map(k=><fieldset key={k} className={grid}>
          <legend className="py-2 font-semibold">Trả {k.toLowerCase()}</legend>
          {field(k+'Grace','Ân hạn',['Không ân hạn','Ân hạn'])}
          {s.details?.[k+'Grace'] === 'Ân hạn' && field(k+'Months','Số tháng ân hạn')}
          {field(k+'Cycle','Kỳ trả',['Cuối kỳ','Định kỳ'])}
          {s.details?.[k+'Cycle'] === 'Định kỳ' && field(k+'Day','Ngày trả hàng tháng')}
          {field(k+'First','Ngày trả đầu tiên')}
        </fieldset>)}
        <div className={grid}>
          {field('periods','Số kỳ trả nợ')}{field('regular','Số tiền mỗi kỳ (đồng)')}
          {field('final','Số tiền kỳ cuối (đồng)')}{field('debit','Tài khoản thu nợ tự động')}
          {field('feeAccount','Tài khoản thu phí/ký quỹ')}
        </div>
      </details>
  </>;
}

function GuaranteeFields({s,patch}: Props) {
  return (
      <div className={grid}>
        <label>Trị giá bảo lãnh (VNĐ)<input className={input} value={s.guaranteeAmount ?? ''} onChange={e=>patch({guaranteeAmount:formatMoneyInput(e.target.value)})}/>
          {moneyTextToWords(s.guaranteeAmount)}</label>
        {Object.entries(guaranteeFields).map(([key,label])=><label key={key}>{label}
          <input className={input} value={s.guarantee?.[key] ?? ''} onChange={e=>patch({guarantee:{...s.guarantee,[key]:e.target.value}})}/>
        </label>)}
      </div>
  );
}

export function Bm02Section({s,patch,id}: Props & {id: Section}) {
  const selected = s.sections ?? allSections;
  const field = detailField({s,patch});
  const limit = selected.find(k => k === 'revolving' || k === 'single');
  const approval = selected.find(k => k === 'before' || k === 'after' || k === 'other');
  return <div className="space-y-3 text-sm">
        {id === limit && field('limit','Tổng mức cấp tín dụng tối đa (đồng)')}
        {id === 'assets' && field('unit','Đơn vị tính giá trị tài sản')}
        {id === approval && field('approval','Số và ngày văn bản phê duyệt')}
        {id === 'loan' ? <LoanFields {...{s,patch}}/> :
          id === 'guarantee' ? <GuaranteeFields {...{s,patch}}/> : <Rows {...{s,patch,id}}/>}
        {id === approval && field('complete','Thực hiện phê duyệt',['Đã thực hiện đầy đủ','Chưa thực hiện đầy đủ'])}
  </div>;
}

export function Bm02Review({s,patch}: Props) {
  const field = detailField({s,patch});
  return <div className="space-y-3 text-sm">
    <div className={grid}>{field('cicDate','Ngày tra cứu CIC')}{field('debt','Phát sinh nợ từ nhóm 2 trở lên',['Không','Có'])}</div>
    {s.details?.debt === 'Có' && field('debtApproval','Phê duyệt giải ngân khi phát sinh nợ')}
    {field('notes','Các nội dung khác')}
    {field('valid','Đánh giá hồ sơ giải ngân',['Đầy đủ và hợp lệ','Chưa đầy đủ và hợp lệ'])}
    {s.details?.valid === 'Chưa đầy đủ và hợp lệ' && field('reason','Lý do')}
  </div>;
}
