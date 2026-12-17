import { Plus, Trash2 } from 'lucide-react';
import { DateInput } from '../../DateInput';
import { Button } from '../../ui/Button';
import { table } from '../appraisal/BM11Tables';
import { BANK_LIST } from '../../../lib/documentOptions';
import { formatMoneyInput, parseMoneyInput, formatMoneyWith } from '../../../lib/utils';
import { newStage, firstStageAmount } from '../../../lib/documents/paymentStages';
import { stageTotal } from '../../../lib/disbursement/draft';
import { cell, field, grid, type Form } from './controls';

export function Payment({ data, patch }: Form) {
  const { common: c, dates } = data;
  const { bank, stages } = c;
  const amount = c.disbursementAmount ?? '';
  const auto = parseMoneyInput(amount) > 0;
  const edit = (i: number, p: Partial<(typeof stages)[number]>) =>
    patch({ stages: stages.map((s, j) => (i === j ? { ...s, ...p } : s)) });
  return (
    <>
      <div className={grid}>
        <label>
          Tổng giá trị (VNĐ)
          <input className={field} readOnly value={c.totalAmount || '0'} />
        </label>
        <label>
          Số tiền giải ngân (VNĐ)
          <input
            className={field}
            inputMode="numeric"
            value={amount}
            onChange={(e) => patch({ disbursementAmount: formatMoneyInput(e.target.value) })}
          />
        </label>
        <label>
          Vốn tự có (VNĐ)
          <input className={field} readOnly value={formatMoneyWith(firstStageAmount(c.totalAmount, amount))} />
        </label>
      </div>
      <div className="flex gap-5">
        {(['transfer', 'cash'] as const).map((k) => (
          <label key={k} className="flex gap-2 items-center">
            <input
              className="accent-accent"
              type="radio"
              name="payment"
              checked={c.payMethod === k}
              onChange={() => patch({ payMethod: k })}
            />
            {k === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}
          </label>
        ))}
      </div>
      {c.payMethod === 'transfer' ? (
        <div className={grid}>
          <label>
            Số tài khoản
            <input
              className={field}
              value={bank.accNo}
              onChange={(e) => patch({ bank: { ...bank, accNo: e.target.value } })}
            />
          </label>
          <label>
            Ngân hàng
            <select
              className={field}
              value={bank.name}
              onChange={(e) => patch({ bank: { ...bank, name: e.target.value } })}
            >
              <option value="">Chọn ngân hàng</option>
              {[...new Set([...BANK_LIST, bank.name].filter(Boolean))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Chi nhánh
            <input
              className={field}
              value={bank.branch}
              onChange={(e) => patch({ bank: { ...bank, branch: e.target.value } })}
            />
          </label>
        </div>
      ) : (
        <div className="p-3 bg-surface rounded-lg">
          {[c.partyB.name, c.partyB.cccd, c.partyB.cccdDate, c.partyB.cccdPlace].filter(Boolean).join(' · ') ||
            'Chưa có thông tin người nhận'}
        </div>
      )}
      <div className="flex justify-between items-center">
        <h2 className="font-semibold">Tiến độ thanh toán</h2>
        <Button
          variant="secondary"
          leftIcon={<Plus size={16} />}
          onClick={() => patch({ stages: [...stages, newStage(stages, crypto.randomUUID())] })}
        >
          Thêm đợt thanh toán
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className={table + ' min-w-[800px]'}>
          <thead>
            <tr>
              {['Đợt', 'Ngày thanh toán', 'Trạng thái', 'Nội dung', 'Số tiền', ''].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stages.map((s, i) => (
              <tr key={s.id}>
                <td className="w-28">
                  <input
                    aria-label={'Đợt ' + (i + 1)}
                    className={cell}
                    value={s.stageName}
                    onChange={(e) => edit(i, { stageName: e.target.value })}
                  />
                </td>
                <td className="w-40">
                  <DateInput
                    className={cell}
                    ariaLabel={'Ngày thanh toán ' + (i + 1)}
                    value={dates[s.id] ?? ''}
                    onChange={(d) => patch({}, { dates: { ...dates, [s.id]: d } })}
                  />
                </td>
                <td>
                  <select
                    className={cell}
                    aria-label={'Trạng thái ' + (i + 1)}
                    disabled={auto && !i}
                    value={s.status}
                    onChange={(e) => edit(i, { status: e.target.value as typeof s.status })}
                  >
                    <option value="paid">Đã thanh toán</option>
                    <option value="current">Đề nghị thanh toán</option>
                    <option value="future">Chờ thanh toán sau</option>
                  </select>
                </td>
                <td>
                  <input
                    className={cell}
                    aria-label={'Nội dung ' + (i + 1)}
                    value={s.note ?? ''}
                    onChange={(e) => edit(i, { note: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    className={cell + ' text-right'}
                    inputMode="numeric"
                    aria-label={'Số tiền ' + (i + 1)}
                    value={s.amount}
                    readOnly={auto && (!i || stages.length === 2)}
                    onChange={(e) => edit(i, { amount: formatMoneyInput(e.target.value) })}
                  />
                </td>
                <td>
                  <Button
                    variant="ghost"
                    disabled={auto && (!i || stages.length === 2)}
                    aria-label={'Xóa đợt ' + (i + 1)}
                    onClick={() => patch({ stages: stages.filter((t) => s.id !== t.id) })}
                  >
                    <Trash2 size={16} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-accent-soft font-bold text-accent">
              <td colSpan={4} className="p-3">
                TỔNG CỘNG
              </td>
              <td className="text-right px-2.5">{formatMoneyWith(stageTotal(c))}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {parseMoneyInput(amount) > parseMoneyInput(c.totalAmount) ? (
        <p role="alert" className="text-neg">
          Số tiền giải ngân vượt tổng giá trị.
        </p>
      ) : (
        stages.length > 0 &&
        stageTotal(c) !== parseMoneyInput(c.totalAmount) && (
          <p role="alert" className="text-neg">
            Tổng các đợt thanh toán chưa khớp tổng giá trị.
          </p>
        )
      )}
    </>
  );
}
