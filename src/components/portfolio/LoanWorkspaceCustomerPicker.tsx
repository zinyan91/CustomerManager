import { Search } from 'lucide-react';
import type { CustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';
import { useBorrowerContractSearch } from '../../hooks/useBorrowerContractSearch';
import { displayLoanTrackingCode } from '../../lib/loanTracking/management';
import { BTN_PRIMARY, RADIUS_CONTROL, SECTION_LABEL, UI } from '../../lib/uiClasses';
import { CustomerPicker } from '../ui/CustomerPicker';

interface Props {
  borrowers: CustomerProductDirectory;
  customerId: number | null;
  onSelectCustomer: (id: number | null) => void;
}

export function LoanWorkspaceCustomerPicker({ borrowers, customerId, onSelectCustomer }: Props) {
  const { number, setNumber, searching, search, error, reset } = useBorrowerContractSearch(borrowers.options, onSelectCustomer);
  const customer = borrowers.customers.find(row => row.Id === customerId);
  const disabled = borrowers.loading || !!borrowers.error;
  const field = `${RADIUS_CONTROL} h-9 w-full border px-3 text-xs`;

  return (
    <form className="flex min-w-0 basis-full flex-col gap-2 lg:basis-0 lg:grow" onSubmit={event => { event.preventDefault(); void search(); }}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] items-end gap-2 md:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className={`${SECTION_LABEL} mb-1`}>Khách hàng vay</div>
          <CustomerPicker customers={borrowers.options} selectedCustomerId={customerId}
            onSelectCustomer={id => { reset(); onSelectCustomer(id); }} showCifInTrigger={false}
            className="h-9" ariaLabel="Chọn KH vay" disabled={disabled}
            placeholder={borrowers.loading ? 'Đang tải KH vay…' : `Chọn KH vay (${borrowers.options.length})`} />
        </div>
        <label className="block min-w-0">
          <span className={`${SECTION_LABEL} mb-1 block`}>CIF KH</span>
          <input className={`${field} ${UI.readonlyInputStyle} font-mono`} readOnly value={displayLoanTrackingCode(customer?.CifKh.trim() ?? '', 'cif')} />
        </label>
        <label className="block min-w-0">
          <span className={`${SECTION_LABEL} mb-1 block`}>Số HĐTD</span>
          <input className={`${field} ${UI.inputStyle}`} disabled={disabled || searching} value={number} onChange={event => setNumber(event.target.value)} />
        </label>
        <button type="submit" className={`${BTN_PRIMARY} inline-flex h-9 items-center justify-center gap-2 px-3 text-xs`}
          disabled={disabled || searching || !number.trim()}>
          <Search className="size-3.5" aria-hidden="true" />{searching ? 'Đang tìm…' : 'Tìm kiếm'}
        </button>
      </div>
      {(borrowers.error || error) && <p role="alert" className="text-xs text-neg">{borrowers.error || error}</p>}
    </form>
  );
}
