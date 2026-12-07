import type { Customer } from '../../types';
import type { CustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';
import { Select } from '../ui/Field';

type FilterProps = Pick<CustomerProductDirectory, 'showAll' | 'setShowAll' | 'error'>;

export function CustomerProductFilter({ showAll, setShowAll, error }: FilterProps) {
  return <>
    <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
      <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />
      Hiện tất cả KH
    </label>
    {error && <span role="alert" className="text-xs text-neg">{error}</span>}
  </>;
}

interface Props {
  directory: CustomerProductDirectory;
  label: string;
  customer: Customer | null;
  onSelect: (id: number | null) => void;
  allowShowAll?: boolean;
  className?: string;
}

export function CustomerProductPicker({ directory, label, customer, onSelect, allowShowAll = true, className = '' }: Props) {
  const { options, loading, showAll } = directory;
  const display = customer && !options.some(item => item.Id === customer.Id) ? [customer, ...options] : options;
  return (
    <div data-workspace-panel className={`workspace-toolbar flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 ${className}`}>
      <div className="w-full max-w-md">
        <Select aria-label={label} className="scheme-light dark:scheme-dark" value={customer?.Id ?? ''}
          onChange={e => onSelect(e.target.value ? Number(e.target.value) : null)}>
          <option value="">{loading && !showAll ? 'Đang tải khách hàng…' : `${showAll ? 'Tất cả KH' : label} (${options.length})`}</option>
          {display.map(c => <option key={c.Id} value={c.Id}>{c.FullName} (CIF: {c.CifKh})</option>)}
        </Select>
      </div>
      {allowShowAll ? <CustomerProductFilter {...directory} />
        : directory.error && <span role="alert" className="text-xs text-neg">{directory.error}</span>}
    </div>
  );
}
