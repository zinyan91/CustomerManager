import { useId } from 'react';
import { Trash2 } from 'lucide-react';
import { useDocumentContracts } from '../../../hooks/useDocumentContracts';
import { loanTotal, type Bm14Loan } from '../../../lib/bm14Loans';
import { formatMoneyInput } from '../../../lib/utils';

const fields = [
  ['contractNo', 'Số HĐTD'], ['gnnNo', 'Số giấy nhận nợ'], ['loanAccNo', 'Số tài khoản vay'],
  ['principalAmount', 'Gốc (đồng)'], ['interestAmount', 'Lãi (đồng)'],
] as const;

interface Props {
  customerId?: number | null;
  rows: Bm14Loan[];
  onChange: (rows: Bm14Loan[]) => void;
}

export function Bm14LoanTable({ customerId, rows, onChange }: Props) {
  const contracts = useDocumentContracts(customerId);
  const list = useId();
  return (
    <div className="min-w-0 space-y-2">
      <datalist id={list}>
        {contracts?.numbers.map(number => <option key={number} value={number} />)}
      </datalist>
      {contracts?.error && <div role="alert" className="text-neg">{contracts.error}</div>}
      <div className="overflow-x-auto rounded-xl border border-line/70">
        <table className="w-full min-w-[680px] table-fixed text-[13px]">
          <thead className="bg-surface text-ink-muted">
            <tr>
              <th className="w-10 py-2">STT</th>
              {fields.map(([key, label]) => <th key={key} className="px-1">{label}</th>)}
              <th className="w-10" aria-label="Xóa" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-line/70">
                <th scope="row">{i + 1}</th>
                {fields.map(([key, label]) => {
                  const money = key === 'principalAmount' || key === 'interestAmount';
                  return (
                    <td key={key} className="p-1">
                      <input aria-label={label + ' khoản ' + (i + 1)}
                        list={key === 'contractNo' ? list : undefined}
                        inputMode={money ? 'numeric' : 'text'}
                        className={'w-full rounded-lg border border-line/70 bg-surface/80 px-2 py-2 focus:border-accent ' + (money ? 'text-right tabular-nums' : '')}
                        value={row[key] ?? ''}
                        onChange={e => {
                          const value = money ? formatMoneyInput(e.target.value) : e.target.value;
                          onChange(rows.map((item, j) => j === i ? { ...item, [key]: value } : item));
                        }} />
                    </td>
                  );
                })}
                <td>
                  <button type="button" aria-label={'Xóa khoản vay ' + (i + 1)} disabled={rows.length === 1}
                    className="p-2 text-neg disabled:opacity-30" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-line/70 font-semibold tabular-nums">
            <tr>
              <th colSpan={4} className="p-2 text-left">Tổng cộng</th>
              <td className="px-3 text-right break-all">{loanTotal(rows, 'principalAmount')}</td>
              <td className="px-3 text-right break-all">{loanTotal(rows, 'interestAmount')}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <button type="button" className="rounded-lg border border-line px-3 py-2 text-[13px] font-semibold text-accent"
        onClick={() => onChange([...rows, {}])}>Thêm khoản vay</button>
    </div>
  );
}
