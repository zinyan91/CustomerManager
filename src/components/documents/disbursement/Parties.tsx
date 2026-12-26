import { Button } from '../../ui/Button';
import { CustomerPicker } from '../../ui/CustomerPicker';
import { DisbursementPayeePicker } from '../../ui/DisbursementPayeePicker';
import { DateInput } from '../../DateInput';
import { useProposalBorrowers } from '../../../hooks/useProposalBorrowers';
import { useDrawPayees } from '../../../hooks/useDrawPayees';
import type { Customer } from '../../../types';
import { partyTitle, type Party } from '../registry/types';
import { buyer } from '../../../lib/disbursement/draft';
import { field, grid, type Form } from './controls';

function PartyFields({ p, set, buying }: { p: Party; set: (p: Party) => void; buying: boolean }) {
  return (
    <div
      className={
        buying ? 'grid sm:grid-cols-[2fr_7rem] xl:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1.5fr)] gap-3' : grid
      }
    >
      <label>
        Họ và tên
        <input className={field} value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
      </label>
      {buying && (
        <label>
          Xưng hô
          <select
            className={field}
            value={partyTitle(p)}
            onChange={(e) => set({ ...p, gender: e.target.value === 'Ông' ? 'male' : e.target.value === 'Bà' ? 'female' : undefined })}
          >
            <option>Ông/Bà</option>
            <option>Ông</option>
            <option>Bà</option>
          </select>
        </label>
      )}
      <label className={buying ? 'sm:col-span-2 xl:col-span-1' : 'sm:col-span-2'}>
        Địa chỉ
        <input className={field} value={p.address} onChange={(e) => set({ ...p, address: e.target.value })} />
      </label>
      <div className={'col-span-full ' + grid}>
        <label>
          CCCD/CC
          <input className={field} value={p.cccd} onChange={(e) => set({ ...p, cccd: e.target.value })} />
        </label>
        <label>
          Ngày cấp
          <DateInput className={field} value={p.cccdDate} onChange={(v) => set({ ...p, cccdDate: v })} />
        </label>
        <label>
          Nơi cấp
          <input
            className={field}
            value={p.cccdPlace}
            onChange={(e) => set({ ...p, cccdPlace: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

export function Parties({ data, patch, customers }: Form & { customers: Customer[] }) {
  const b = useProposalBorrowers(customers);
  const payees = useDrawPayees(data, patch);
  const c = data.common;
  const commitment = data.selected[0] === 'cam_ket';
  return (
    <>
      {!commitment && <section className="bm11-person space-y-3">
        <h2>Bên mua</h2>
        {b.error ? (
          <div role="alert">
            {b.error} <Button onClick={b.retry}>Thử lại</Button>
          </div>
        ) : (
          <CustomerPicker
            customers={b.customers}
            selectedCustomerId={data.customerId ?? null}
            placeholder="Chọn khách hàng"
            ariaLabel="Chọn khách hàng"
            onSelectCustomer={(id) =>
              patch({ partyA: buyer(customers.find((x) => x.Id === id)) }, { customerId: id ?? undefined })
            }
          />
        )}
        <PartyFields buying p={c.partyA} set={(partyA) => patch({ partyA })} />
      </section>}
      <section className="bm11-person space-y-3">
        <h2>{commitment ? 'Bên cam kết' : 'Bên bán / Người thụ hưởng'}</h2>
        <div className="flex gap-3 flex-wrap">
          <div className="min-w-56 flex-1">
            <DisbursementPayeePicker
              payees={payees.list}
              selectedPayeeId={data.payeeId ?? null}
              onSelectPayee={payees.select}
              disabled={payees.busy}
            />
          </div>
          {!data.payeeId && (
            <Button variant="outline" disabled={payees.busy || !c.partyB.name.trim()} onClick={payees.save}>
              Lưu người thụ hưởng
            </Button>
          )}
        </div>
        {payees.error && (
          <p role="alert" className="text-neg">
            {payees.error}
          </p>
        )}
        {!commitment && payees.accounts.length > 1 && (
          <label>
            Tài khoản thụ hưởng
            <select
              className={field}
              value={payees.accounts.findIndex(
                (a) => a.accountNumber === c.bank.accNo && a.bankName === c.bank.name,
              )}
              onChange={(e) => {
                const a = payees.accounts[Number(e.target.value)];
                patch({
                  bank: {
                    owner: c.partyB.name,
                    name: a.bankName,
                    accNo: a.accountNumber,
                    branch: a.bankBranch ?? '',
                  },
                });
              }}
            >
              <option disabled value="-1">
                Chọn tài khoản
              </option>
              {payees.accounts.map((a, i) => (
                <option key={i} value={i}>
                  {a.bankName} · {a.accountNumber}
                </option>
              ))}
            </select>
          </label>
        )}
        <PartyFields buying={false} p={c.partyB} set={(partyB) => patch({ partyB })} />
      </section>
      {!commitment && <div className={grid}>
        <label>
          Ngày ký hợp đồng / lập bảng kê
          <DateInput
            className={field}
            value={c.contractDate}
            onChange={(contractDate) => patch({ contractDate })}
          />
        </label>
        {data.selected.includes('sale_contract') && (
          <label>
            Ngày thanh toán hết
            <DateInput className={field} value={c.endDate} onChange={(endDate) => patch({ endDate })} />
          </label>
        )}
      </div>}
    </>
  );
}
