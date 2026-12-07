import type { Customer } from '../../types';
import type { CustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';
import { Select } from '../ui/Field';

interface Props {
  directory: CustomerProductDirectory;
  label: string;
  customer: Customer | null;
  onSelect: (id: number | null) => void;
  className?: string;
}

export function CustomerProductPicker({ directory, label, customer, onSelect, className = '' }: Props) {
  const { options, loading } = directory;
  const selected = options.find(item => item.Id === customer?.Id);
  return (
    <div data-workspace-panel className={`workspace-toolbar flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 ${className}`}>
      <div className="w-full max-w-md">
        <Select aria-label={label} className="scheme-light dark:scheme-dark" value={selected?.Id ?? ''}
          onChange={e => onSelect(e.target.value ? Number(e.target.value) : null)}>
          <option value="">{loading ? 'Đang tải khách hàng…' : `Chọn ${label} (${options.length})`}</option>
          {options.map(c => <option key={c.Id} value={c.Id}>{c.FullName} (CIF: {c.CifKh})</option>)}
        </Select>
      </div>
      {directory.error && <span role="alert" className="text-xs text-neg">{directory.error}</span>}
    </div>
  );
}
