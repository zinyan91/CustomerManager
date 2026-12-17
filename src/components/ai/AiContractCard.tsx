import { useContractProposal, type useContractDirectory } from '../../hooks/useContractProposal';
import type { LoanDocument } from '../../lib/contractIntake';
import { fmtMoney } from '../../lib/utils';

interface Props {
  document: LoanDocument;
  directory: ReturnType<typeof useContractDirectory>;
  dismiss: () => void;
}

export function AiContractCard({ document: doc, directory, dismiss }: Props) {
  const { save, saved, saving, check, customers, selected, choose, needsCif, review, error, transferError, lines } = useContractProposal(doc, directory);
  const values = { ...check?.existing, ...check?.fields };
  const input = 'block w-full rounded border border-line bg-surface p-2 mt-1';
  if (saved) return <section role="status" className="flex justify-between gap-3 rounded-xl border border-line p-3 text-xs">
    <strong>{saved}</strong><button type="button" onClick={dismiss} aria-label="Đóng">×</button>
  </section>;
  return (
    <section className="rounded-xl border border-line bg-surface p-3 text-xs space-y-2">
      <div className="flex justify-between gap-3">
        <strong>HĐTD {doc.number}</strong>
        <button type="button" disabled={saving} onClick={dismiss} aria-label="Bỏ đề xuất">×</button>
      </div>
      <p>{doc.method}{doc.amount ? ' · ' + fmtMoney(doc.amount) : ''}</p>
      {error ? <div role="alert" className="text-neg">{error} <button type="button" onClick={directory.reload}>Tra lại</button></div>
        : !directory.records ? <p role="status">Đang tra khách hàng và HĐTD…</p>
        : <>
          {customers.length === 1 && !needsCif ? <p>{selected?.FullName} · CIF {selected?.CifKh}</p> :
            <select disabled={saving} aria-label="Khách hàng vay" className="w-full rounded border border-line bg-surface p-2"
              value={selected?.Id ?? ''} onChange={e => choose(Number(e.target.value))}>
              <option value="">Chọn khách hàng vay</option>
              {customers.map(c => <option key={c.Id} value={c.Id}>{c.FullName} · CIF {c.CifKh}</option>)}
            </select>}
          {selected && !lines && !transferError && <p role="status">Đang đối chiếu HĐTC và TSBĐ…</p>}
          {lines?.map((line, i) => <p key={i}>{line}</p>)}
          {check && selected && <form key={selected.Id} className="space-y-2" onSubmit={event => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void save(Number(form.get('amount')), Number(form.get('months')));
          }}>
            {values.LoanPurpose && <p>{values.LoanPurpose}</p>}
            {doc.signed && <p>Ngày ký {doc.signed.split('-').reverse().join('/')}</p>}
            {values.ContractStartDate && <p>Hiệu lực từ {values.ContractStartDate.split('-').reverse().join('/')}</p>}
            {values.ContractEndDate && <p>Hết hiệu lực {values.ContractEndDate.split('-').reverse().join('/')}</p>}
            {values.IsUnsecured && <p>Không có TSBĐ</p>}
            <fieldset disabled={saving} className="grid grid-cols-2 gap-2">
              <label>Số tiền (VNĐ)
                <input className={input} aria-label="Số tiền (VNĐ)" name="amount" type="number" min="1" required defaultValue={values.ContractAmount ?? ''} />
              </label>
              <label>Kỳ hạn (tháng)
                <input className={input} aria-label="Kỳ hạn (tháng)" name="months" type="number" min="1" max="360" required defaultValue={values.LoanTenorMonths ?? ''} />
              </label>
            </fieldset>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={saving || check.conflict || (!values.IsUnsecured && !check.selected.length)}
                className="rounded-lg bg-accent px-3 py-2 font-semibold text-white disabled:opacity-50">Lưu HĐTD</button>
              <button type="button" disabled={saving} onClick={review}>Mở biểu mẫu khoản vay</button>
            </div>
          </form>}
          {transferError && <p role="alert" className="text-neg">{transferError} <button type="button" onClick={directory.reload}>Tra lại</button></p>}
        </>}
    </section>
  );
}
