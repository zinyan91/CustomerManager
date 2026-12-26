import { CustomerGenderField } from './CustomerGenderField';
import type { IdentityDraft } from '../../lib/customerIdentity';
import React, { memo, useState } from 'react';
import { UserCheck, Trash2, Archive, ArchiveRestore, Sparkles, Plus, Check } from 'lucide-react';
import type { Customer } from '../../types';
import { UI, BTN_PRIMARY, BTN_SECONDARY, BTN_DANGER } from '../../lib/uiClasses';
import { formatNationalId } from '../../lib/utils';
import { DateInput } from '../DateInput';
import { CCCD_ISSUE_PLACES } from '../../lib/documentOptions';
import { isCustomerArchived } from '../../lib/customerStatus';

interface CustomerDrawerFormProps {
  isOpen: boolean;
  primaryLabel?: string;
  onClose: () => void;
  selectedCustomer: Customer | null;
  drawerTab: 'basic' | 'khlq';
  setDrawerTab: (tab: 'basic' | 'khlq') => void;
  formState: {
    identity: IdentityDraft;
    setIdentity: React.Dispatch<React.SetStateAction<IdentityDraft>>;
    inputCif: string; setInputCif: (v: string) => void;
    inputFullName: string; setInputFullName: (v: string) => void;
    inputNationalId: string; setInputNationalId: (v: string) => void;
    inputIdCardIssueDate: string; setInputIdCardIssueDate: (v: string) => void;
    inputIdCardIssuePlace: string; setInputIdCardIssuePlace: (v: string) => void;
    inputPhone: string; setInputPhone: (v: string) => void;
    inputEmail: string; setInputEmail: (v: string) => void;
    inputAddress: string; setInputAddress: (v: string) => void;
    inputAccountNumber: string; setInputAccountNumber: (v: string) => void;
    inputMaritalStatus: string; setInputMaritalStatus: (v: string) => void;
    inputCifKhlq: string; setInputCifKhlq: (v: string) => void;
    inputKhlqRelationship: string; setInputKhlqRelationship: (v: string) => void;
    inputSpouseName: string; setInputSpouseName: (v: string) => void;
    inputSpouseNationalId: string; setInputSpouseNationalId: (v: string) => void;
    inputSpousePhone: string; setInputSpousePhone: (v: string) => void;
    inputSpouseAccountNumber: string; setInputSpouseAccountNumber: (v: string) => void;
    inputKhlqAddress: string; setInputKhlqAddress: (v: string) => void;
    inputOwnerId: string; setInputOwnerId: (v: string) => void;
    inputOfficerCode: string; setInputOfficerCode: (v: string) => void;
    canAssignOwner: boolean;
    ownerOptions: { userId: string; fullName: string }[];
  };
  onSave: (e?: React.FormEvent, options?: { continueAdding?: boolean }) => void;
  onDelete: () => void;
  onParseSnippet?: (raw: string) => void;
  canDelete?: boolean;
  readOnly?: boolean;
  onArchive?: () => void;
  archiving?: boolean;
}

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/Dialog';

export const CustomerDrawerForm = memo<CustomerDrawerFormProps>(({
  isOpen,
  primaryLabel = 'KH vay',
  onClose,
  selectedCustomer,
  drawerTab,
  setDrawerTab,
  formState,
  onSave,
  onDelete,
  onParseSnippet,
  canDelete = true,
  readOnly = false,
  onArchive,
  archiving = false,
}) => {
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState('');


  const handleApplySmartPaste = () => {
    if (onParseSnippet && smartPasteText.trim()) {
      onParseSnippet(smartPasteText);
      setSmartPasteText('');
      setSmartPasteOpen(false);
    }
  };

  const isMarried = formState.inputMaritalStatus === 'Đã kết hôn';
  const { identity, setIdentity } = formState;
  const update = (patch: Partial<IdentityDraft>) => setIdentity(prev => ({ ...prev, ...patch }));
  const spouse = drawerTab === 'khlq';
  const same = spouse ? identity.spouseSame : identity.same;
  const permanent = spouse ? formState.inputKhlqAddress : formState.inputAddress;
  const place = spouse ? identity.place : formState.inputIdCardIssuePlace;
  const field = 'w-full min-w-0 h-10 border rounded-lg px-2.5 font-medium ' + UI.inputStyle;
  const group = 'grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-line p-3 sm:p-4';
  const label = 'flex min-w-0 flex-col gap-1 font-semibold text-ink';
  const title = 'col-span-full text-sm font-bold text-ink';
  const required = <span className="text-neg">*</span>;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="2xl" className="md:max-w-3xl p-0 overflow-hidden max-h-[92vh]">
        {/* Modal Header */}
        <DialogHeader className="p-4 sm:px-6 bg-surface/40 flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-accent-soft border border-accent/30 text-accent shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-sm font-bold text-ink tracking-tight flex items-center gap-2">
                <span>{selectedCustomer ? `HỒ SƠ KHÁCH HÀNG: ${selectedCustomer.FullName}` : 'Thêm khách hàng'}</span>
              </DialogTitle>
              <DialogDescription className={selectedCustomer ? 'text-xs text-ink-muted' : 'sr-only'}>
                {selectedCustomer ? `Mã CIF: ${selectedCustomer.CifKh}` : 'Thông tin khách hàng'}
              </DialogDescription>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pr-6">
            {!selectedCustomer && onParseSnippet && (
              <button
                type="button"
                onClick={() => setSmartPasteOpen(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  smartPasteOpen
                    ? 'bg-accent text-accent-ink border-accent shadow-xs'
                    : 'bg-panel-muted text-accent border-accent/30 hover:bg-accent-soft'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Dán nhanh</span>
              </button>
            )}
          </div>
        </DialogHeader>

        {/* Smart Paste Expandable Area */}
        {smartPasteOpen && (
          <div className="p-4 bg-accent-soft/20 border-b border-accent/20 space-y-2 animate-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between text-[11px] text-accent font-semibold">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Dán chuỗi văn bản (Email, tin nhắn, ghi chú CIF/CCCD/SĐT/Tên...) để tự động bóc tách:
              </span>
              <button
                type="button"
                onClick={() => setSmartPasteOpen(false)}
                className="text-ink-faint hover:text-ink"
              >
                Đóng
              </button>
            </div>
            <textarea
              rows={3}
              value={smartPasteText}
              onChange={e => setSmartPasteText(e.target.value)}
              placeholder="Ví dụ: CIF: 005299617 - KH: NGUYEN VAN AN - CCCD: 079090001234 - SDT: 0909123456 - STK: 190333444555 - ĐC: 123 Lê Lợi, Q1, TPHCM"
              className={`w-full p-2.5 rounded-lg text-xs border ${UI.inputStyle}`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSmartPasteText('')}
                className="px-3 py-1 rounded-md text-[11px] text-ink-faint hover:text-ink"
              >
                Xóa văn bản
              </button>
              <button
                type="button"
                onClick={handleApplySmartPaste}
                disabled={!smartPasteText.trim()}
                className={`${BTN_PRIMARY} px-3.5 py-1.5 text-xs flex items-center gap-1.5`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Nhận diện & Tự điền</span>
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={event => readOnly ? event.preventDefault() : onSave(event)}
          className="flex-1 overflow-y-auto px-4 sm:px-6 space-y-4 text-xs custom-scrollbar"
        >
          <div className="sticky top-0 z-10 flex gap-5 border-b border-line bg-panel pt-3">
            {(['basic', 'khlq'] as const).map(tab => (
              <button type="button" key={tab} aria-pressed={drawerTab === tab} onClick={() => setDrawerTab(tab)}
                className={drawerTab === tab ? 'border-b-2 border-accent pb-2 font-bold text-accent' : 'pb-2 text-ink-muted'}>
                {tab === 'basic' ? primaryLabel : 'KH hôn phối'}
              </button>
            ))}
          </div>
          <fieldset key={drawerTab} disabled={readOnly} className="min-w-0 space-y-3">
            <section className={group}>
              <h3 className={title}>Thông tin cá nhân</h3>
              <label className={label}>
                <span>Mã CIF {!spouse && required}</span>
                <input className={field} autoFocus={!selectedCustomer && !spouse}
                  value={spouse ? formState.inputCifKhlq : formState.inputCif}
                  onChange={e => (spouse ? formState.setInputCifKhlq : formState.setInputCif)(e.target.value)} />
              </label>
              <label className={label + ' sm:col-span-2'}>
                <span>Họ và tên {(!spouse || isMarried) && required}</span>
                <input className={field} value={spouse ? formState.inputSpouseName : formState.inputFullName}
                  onChange={e => (spouse ? formState.setInputSpouseName : formState.setInputFullName)(e.target.value)} />
              </label>
              <div className={label}>
                <label htmlFor="customer-birth">Ngày sinh</label>
                <DateInput id="customer-birth" className={field} value={spouse ? identity.spouseBirth : identity.birth}
                  onChange={birth => update(spouse ? { spouseBirth: birth } : { birth })} />
              </div>
              <CustomerGenderField spouse={spouse} identity={identity} update={update} field={field} />
              <label className={label}>
                {spouse ? 'Quan hệ với khách hàng' : 'Tình trạng hôn nhân'}
                {spouse ? (
                  <select className={field} value={formState.inputKhlqRelationship} onChange={e => {
                    if (e.target.value === 'Vợ / Chồng') formState.setInputMaritalStatus('Đã kết hôn');
                    formState.setInputKhlqRelationship(e.target.value);
                  }}>
                      <option value="Vợ / Chồng">Vợ / Chồng</option>
                      <option value="Người bảo lãnh">Người bảo lãnh thanh toán</option>
                      <option value="Bên bảo đảm (Chủ TSĐB)">Bên bảo đảm (Chủ TSĐB)</option>
                      <option value="Bố / Mẹ">Bố / Mẹ</option>
                      <option value="Con cái">Con cái</option>
                      <option value="Đại diện pháp luật">Đại diện pháp luật / Chủ DN</option>
                      <option value="Khác">Khác / Người liên quan</option>
                      <option value="Không có KHLQ">Không có KHLQ</option>
                  </select>
                ) : (
                  <select className={field} value={formState.inputMaritalStatus} onChange={e => formState.setInputMaritalStatus(e.target.value)}>
                    {['Độc thân', 'Đã kết hôn', 'Ly hôn', 'Góa'].map(status => <option key={status}>{status}</option>)}
                  </select>
                )}
              </label>
              <label className={label}>Số CCCD
                <input className={field} inputMode="numeric" value={formatNationalId(spouse ? formState.inputSpouseNationalId : formState.inputNationalId)}
                  onChange={e => (spouse ? formState.setInputSpouseNationalId : formState.setInputNationalId)(e.target.value)} />
              </label>
              <div className={label}>
                <label htmlFor="customer-issued">Ngày cấp CCCD</label>
                <DateInput id="customer-issued" className={field} value={spouse ? identity.issued : formState.inputIdCardIssueDate}
                  onChange={issued => spouse ? update({ issued }) : formState.setInputIdCardIssueDate(issued)} />
              </div>
              <label className={label}>Nơi cấp CCCD
                <input list="customer-places" className={field} value={place}
                  onChange={e => spouse ? update({ place: e.target.value }) : formState.setInputIdCardIssuePlace(e.target.value)} />
                <datalist id="customer-places">
                  {CCCD_ISSUE_PLACES.map(p => <option key={p} value={p} />)}
                </datalist>
              </label>
            </section>
            <section className={group}>
              <h3 className={title}>Liên hệ và tài khoản</h3>
              <label className={label}>Số điện thoại
                <input type="tel" className={field} value={spouse ? formState.inputSpousePhone : formState.inputPhone}
                  onChange={e => (spouse ? formState.setInputSpousePhone : formState.setInputPhone)(e.target.value)} />
              </label>
              <label className={label + (spouse ? ' sm:col-span-2' : '')}>Số tài khoản
                <input className={field} value={spouse ? formState.inputSpouseAccountNumber : formState.inputAccountNumber}
                  onChange={e => (spouse ? formState.setInputSpouseAccountNumber : formState.setInputAccountNumber)(e.target.value)} />
              </label>
              {!spouse && <label className={label}>Email
                <input type="email" className={field} value={formState.inputEmail} onChange={e => formState.setInputEmail(e.target.value)} />
              </label>}
              <label className={label + ' col-span-full'}>Địa chỉ thường trú
                <input className={field} value={permanent} onChange={e => (spouse ? formState.setInputKhlqAddress : formState.setInputAddress)(e.target.value)} />
              </label>
              <div className="col-span-full flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="customer-temporary" className="font-semibold">Địa chỉ tạm trú</label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={same} onChange={e => update(spouse ? { spouseSame: e.target.checked } : { same: e.target.checked })} />
                  Tạm trú giống thường trú
                </label>
              </div>
              <input id="customer-temporary" className={field + ' col-span-full -mt-2'} disabled={same}
                value={same ? permanent : spouse ? identity.spouseTemporary : identity.temporary}
                onChange={e => update(spouse ? { spouseTemporary: e.target.value } : { temporary: e.target.value })} />
            </section>
            {!spouse && formState.canAssignOwner && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-line p-4">
                <div>
                  <label htmlFor="customer-owner" className="block font-semibold mb-1 text-ink">Người phụ trách (tài khoản)</label>
                  <select
                    id="customer-owner"
                    value={formState.inputOwnerId}
                    onChange={(e) => formState.setInputOwnerId(e.target.value)}
                    className={`w-full rounded-lg p-2.5 ${UI.inputStyle}`}
                  >
                    <option value="">Mặc định (giữ nguyên hoặc tài khoản của tôi)</option>
                    {formState.ownerOptions.map((o) => (
                      <option key={o.userId} value={o.userId}>{o.fullName}</option>
                    ))}
                  </select>
                </div>
                <label className="block font-semibold text-ink">
                  Mã CBQL
                  <input
                    type="text"
                    value={formState.inputOfficerCode}
                    onChange={e => formState.setInputOfficerCode(e.target.value)}
                    className={`mt-1 w-full rounded-lg p-2.5 ${UI.inputStyle}`}
                  />
                </label>
              </div>
            )}
          </fieldset>

          {/* Sticky Modal Footer Actions */}
          <div className="border-t border-line pt-4 flex flex-wrap items-center justify-between gap-3 sticky bottom-0 bg-panel -mx-4 sm:-mx-6 p-4 sm:px-6 z-10 shadow-lg">
            {selectedCustomer && onArchive && (
              <button
                type="button"
                onClick={onArchive}
                disabled={archiving}
                className={`${BTN_SECONDARY} text-xs py-2 px-3.5 rounded-lg flex items-center gap-1.5 disabled:opacity-60`}
              >
                {isCustomerArchived(selectedCustomer)
                  ? <ArchiveRestore className="w-3.5 h-3.5" />
                  : <Archive className="w-3.5 h-3.5" />}
                <span>{isCustomerArchived(selectedCustomer) ? 'Bỏ lưu trữ' : 'Lưu trữ hồ sơ'}</span>
              </button>
            )}
            {selectedCustomer && canDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className={`${BTN_DANGER} text-xs py-2 px-3.5 rounded-lg flex items-center space-x-1.5`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa khách hàng</span>
              </button>
            ) : !readOnly && (
              <div className="text-[11px] text-ink-faint hidden sm:block">
                Mẹo: Nhấn <kbd className="px-1.5 py-0.5 rounded bg-panel-muted border border-line font-mono font-bold text-ink">Ctrl + Enter</kbd> để lưu nhanh
              </div>
            )}

            <div className="flex flex-wrap justify-end items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-line bg-panel-muted text-ink-muted hover:text-ink font-semibold text-xs transition-colors"
              >
                {readOnly ? 'Đóng' : 'Hủy'}
              </button>

              {!readOnly && !selectedCustomer && (
                <button
                  type="button"
                  onClick={() => onSave(undefined, { continueAdding: true })}
                  className={`${BTN_SECONDARY} px-4 py-2 text-xs flex items-center gap-1.5`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Lưu và thêm</span>
                </button>
              )}

              {!readOnly && <button
                type="submit"
                className="bg-accent hover:opacity-90 text-accent-ink font-bold text-xs py-2 px-5 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                {selectedCustomer ? 'Cập nhật hồ sơ' : 'Lưu hồ sơ'}
              </button>}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
});

CustomerDrawerForm.displayName = 'CustomerDrawerForm';
