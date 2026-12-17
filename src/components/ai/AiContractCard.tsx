import { useContractProposal, type useContractDirectory } from '../../hooks/useContractProposal';
import type { LoanDocument } from '../../lib/contractIntake';
import { fmtMoney } from '../../lib/utils';

interface Props {
  document: LoanDocument;
  directory: ReturnType<typeof useContractDirectory>;
  dismiss: () => void;
}

export function AiContractCard({ document: doc, directory, dismiss }: Props) {
  const { customers, selected, choose, needsCif, review, error, transferError, lines } = useContractProposal(doc, directory);
  return (
    <section className="rounded-xl border border-line bg-surface p-3 text-xs space-y-2">
      <div className="flex justify-between gap-3">
        <strong>HĐTD {doc.number}</strong>
        <button type="button" onClick={dismiss} aria-label="Bỏ đề xuất">×</button>
      </div>
      <p>{doc.method}{doc.amount ? ' · ' + fmtMoney(doc.amount) : ''}</p>
      {error ? <div role="alert" className="text-neg">{error} <button type="button" onClick={directory.reload}>Tra lại</button></div>
        : !directory.records ? <p role="status">Đang tra khách hàng và HĐTD…</p>
        : <>
          {customers.length === 1 && !needsCif ? <p>{selected?.FullName} · CIF {selected?.CifKh}</p> :
            <select aria-label="Khách hàng vay" className="w-full rounded border border-line bg-surface p-2"
              value={selected?.Id ?? ''} onChange={e => choose(Number(e.target.value))}>
              <option value="">Chọn khách hàng vay</option>
              {customers.map(c => <option key={c.Id} value={c.Id}>{c.FullName} · CIF {c.CifKh}</option>)}
            </select>}
          {selected && !lines && !transferError && <p role="status">Đang đối chiếu HĐTC và TSBĐ…</p>}
          {lines?.map((line, i) => <p key={i}>{line}</p>)}
          <button type="button" disabled={!selected || !lines} onClick={review}
            className="rounded-lg bg-accent px-3 py-2 font-semibold text-white disabled:opacity-50">Duyệt HĐTD</button>
          {transferError && <p role="alert" className="text-neg">{transferError} <button type="button" onClick={directory.reload}>Tra lại</button></p>}
        </>}
    </section>
  );
}
