import React, { useEffect, useState } from 'react';
import type { DossierCommon } from '../registry/types';
import type { Bm02Specific } from '../registry/templates/bm02ToTrinhGiaiNgan';
import { CustomerPicker } from '../../ui/CustomerPicker';
import { DateInput } from '../../DateInput';
import { useCustomerOptions } from '../../../hooks/useCustomerOptions';
import { formatMoneyInput } from '../../../lib/utils';
import { moneyTextToWords } from '../../../lib/numberToWords';
import { bm02Spouse } from '../../../lib/bm02Customer';
import { Bm02Tabs } from './Bm02Tabs';
import { Bm02Review } from './Bm02Sections';

const INPUT = 'w-full rounded-xl p-2.5 border border-line/70 bg-surface/80 focus:border-accent text-xs';
const LABEL = 'block mb-1 text-sm font-semibold text-ink-muted';

export const Bm02SpecificForm: React.FC<{
  common: DossierCommon;
  specific: Bm02Specific;
  patch: (p: Partial<Bm02Specific>) => void;
}> = ({ common, specific, patch }) => {
  const { customers, customerLoad } = useCustomerOptions();
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  useEffect(() => {
    const updates: Partial<Bm02Specific> = {};
    if (!specific?.customerName && common?.partyA?.name) updates.customerName = common.partyA.name;
    if (!specific?.cif && common?.partyA?.cif) updates.cif = common.partyA.cif;
    if (!specific?.regNo && common?.partyA?.cccd) updates.regNo = common.partyA.cccd;
    if (!specific?.amount && common?.totalAmount) {
      updates.amount = common.totalAmount;
      updates.amountWords = moneyTextToWords(common.totalAmount);
    }
    if (!specific?.benAccNo && common?.bank?.accNo) updates.benAccNo = common.bank.accNo;
    if (!specific?.benAccOwner && (common?.bank?.owner || common?.partyA?.name)) {
      updates.benAccOwner = common?.bank?.owner || common?.partyA?.name;
    }
    if (!specific?.benBank && common?.bank?.name) updates.benBank = common.bank.name;
    if (Object.keys(updates).length > 0) patch(updates);
  }, [common, specific, patch]);

  const handleSelectCustomer = (id: number | null) => {
    setSelectedCustomerId(id);
    if (id === null) {
      patch({ ...bm02Spouse(), customerName: '', cif: '', regNo: '' });
      return;
    }
    const c = customers.find(item => item.Id === id);
    if (c) {
      patch({
        ...bm02Spouse(c),
        customerName: c.FullName,
        cif: c.CifKh || '',
        regNo: c.NationalId || '',
        benAccNo: c.AccountNumber || specific?.benAccNo || '',
        benAccOwner: c.FullName || specific?.benAccOwner || '',
        benBank: 'Vietbank',
      });
    }
  };

  const handleAmountChange = (val: string) => {
    const formatted = formatMoneyInput(val);
    patch({
      amount: formatted,
      amountWords: moneyTextToWords(formatted),
    });
  };

  return (
    <Bm02Tabs s={specific} patch={patch}
      customer={<div className="space-y-3">
        <div className="space-y-2.5">
          <div>
            <label className={LABEL}>Chọn nhanh từ Danh sách Khách hàng</label>
            <CustomerPicker
              customers={customers}
              customerLoad={customerLoad}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={handleSelectCustomer}
              placeholder="— Tìm theo tên, CIF, SĐT để điền hồ sơ —"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className={LABEL}>Tên Khách hàng</label>
              <input
                className={INPUT}
                placeholder="VD: CÔNG TY TNHH ABC"
                value={specific?.customerName || common?.partyA?.name || ''}
                onChange={e => patch({ customerName: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL}>Mã CIF</label>
              <input
                className={INPUT}
                placeholder="VD: 000001"
                value={specific?.cif || common?.partyA?.cif || ''}
                onChange={e => patch({ cif: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL}>CNĐKKD / CCCD</label>
              <input
                className={INPUT}
                placeholder="VD: 0312345678"
                value={specific?.regNo || common?.partyA?.cccd || ''}
                onChange={e => patch({ regNo: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 border-t border-line pt-3 sm:grid-cols-3">
            <label className="text-sm font-semibold text-ink-muted">Họ tên hôn phối
              <input className={INPUT} value={specific.spouseName ?? ''}
                onChange={e => patch({ spouseName: e.target.value })} />
            </label>
            <label className="text-sm font-semibold text-ink-muted">CIF hôn phối
              <input className={INPUT} value={specific.spouseCif ?? ''}
                onChange={e => patch({ spouseCif: e.target.value })} />
            </label>
            <label className="text-sm font-semibold text-ink-muted">CCCD hôn phối
              <input className={INPUT} value={specific.spouseNationalId ?? ''}
                onChange={e => patch({ spouseNationalId: e.target.value })} />
            </label>
          </div>
        </div>
      </div>}
      branch={<div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={LABEL}>Tên TTKD</label>
            <input
              className={INPUT}
              placeholder="VD: Chi nhánh Sài Gòn"
              value={specific?.centerName || ''}
              onChange={e => patch({ centerName: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL}>Mã TTKD</label>
            <input
              className={INPUT}
              placeholder="VD: 001"
              value={specific?.centerCode || ''}
              onChange={e => patch({ centerCode: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className={LABEL}>Địa danh lập</label>
            <input
              className={INPUT}
              placeholder="VD: TP. Hồ Chí Minh"
              value={specific?.docPlace || ''}
              onChange={e => patch({ docPlace: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL}>Ngày lập tờ trình</label>
            <DateInput
              className={INPUT}
              value={specific?.docDate || common?.contractDate || ''}
              onChange={v => patch({ docDate: v })}
            />
          </div>
          <div>
            <label className={LABEL}>Lần giải ngân</label>
            <input
              className={INPUT}
              placeholder="VD: 1 hoặc Đầu tiên"
              value={specific?.disbursementTime || ''}
              onChange={e => patch({ disbursementTime: e.target.value })}
            />
          </div>
        </div>
      </div>}
      proposal={<div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className={LABEL}>Số tiền giải ngân (VNĐ)</label>
            <input
              className={`${INPUT} font-mono font-bold text-accent`}
              placeholder="VD: 1,000,000,000"
              value={specific?.amount || common?.totalAmount || ''}
              onChange={e => handleAmountChange(e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL}>Mục đích giải ngân</label>
            <input
              className={INPUT}
              placeholder="VD: Thanh toán tiền mua nguyên vật liệu..."
              value={specific?.purpose || ''}
              onChange={e => patch({ purpose: e.target.value })}
            />
          </div>
        </div>
        <p className="text-xs">{moneyTextToWords(specific?.amount || common?.totalAmount)}</p>
      </div>}
      review={<div className="space-y-3">
        <Bm02Review s={specific} patch={patch}/>
        <div>
          <label className={LABEL}>Mã CIF quản lý TKV</label>
          <input
            className={`${INPUT} font-mono sm:w-1/3`}
            placeholder="VD: 000999"
            value={specific?.tkvCif || ''}
            onChange={e => patch({ tkvCif: e.target.value })}
          />
        </div>
      </div>}
    />
  );
};
