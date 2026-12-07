import React from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import type { Customer } from '../../types';
import { UI } from '../../lib/uiClasses';
import { formatPhoneNumber } from '../../lib/utils';
import type { CustomerProductDirectory } from '../../hooks/useCustomerProductDirectory';
import { CustomerProductFilter } from '../customers/CustomerProductPicker';

interface CustomerSearchBarProps {
  compact?: boolean;
  customerDirectory: CustomerProductDirectory;
  dropdownQuery: string;
  setDropdownQuery: (q: string) => void;
  showDropdown: boolean;
  setShowDropdown: (show: boolean) => void;
  dropdownFiltered: Customer[];
  handlePickCustomer: (c: Customer) => void;
  searchCif: string;
  setSearchCif: (s: string) => void;
  searchName: string;
  setSearchName: (s: string) => void;
  searchContract: string;
  setSearchContract: (s: string) => void;
  isSearching: boolean;
  handleSearch: (e: React.FormEvent) => void;
  foundCustomer: Customer | null;
  handleClearSearch: () => void;
}

export const CustomerSearchBar: React.FC<CustomerSearchBarProps> = ({
  compact = false,
  customerDirectory,
  dropdownQuery,
  setDropdownQuery,
  showDropdown,
  setShowDropdown,
  dropdownFiltered,
  handlePickCustomer,
  searchCif,
  setSearchCif,
  searchName,
  setSearchName,
  searchContract,
  setSearchContract,
  isSearching,
  handleSearch,
  foundCustomer,
  handleClearSearch,
}) => {
  return (
    <div data-workspace-panel className="workspace-toolbar relative z-30 border-b border-line bg-panel">
      <div className="relative px-4 pt-3 pb-2">
        <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          <label htmlFor="loan-customer-picker" className="text-xs font-semibold text-ink-muted">
            {customerDirectory.showAll ? 'Tất cả KH' : 'KH vay'} ({customerDirectory.options.length})
          </label>
          <CustomerProductFilter {...customerDirectory} />
        </div>
        <div className="relative">
          <input
            id="loan-customer-picker"
            type="text"
            value={dropdownQuery}
            onChange={e => { setDropdownQuery(e.target.value); setShowDropdown(true); }}
            onClick={() => { setDropdownQuery(''); setShowDropdown(true); }}
            onFocus={() => setShowDropdown(true)}
            onBlur={() => setTimeout(() => setShowDropdown(false), 350)}
            placeholder={foundCustomer
              ? `${foundCustomer.FullName} · CIF ${foundCustomer.CifKh || '—'}`
              : customerDirectory.loading ? 'Đang tải khách hàng…' : 'Tên hoặc CIF'}
            className={`w-full rounded-xl pl-3.5 pr-10 py-2.5 text-xs transition-colors cursor-pointer border border-line/70 bg-surface/80 focus:border-accent ${foundCustomer ? 'placeholder:text-ink placeholder:font-semibold' : ''} ${UI.inputStyle}`}
          />
          <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint pointer-events-none" />
        </div>
        {showDropdown && dropdownFiltered.length > 0 && (
          <div className="absolute left-4 right-4 top-full z-50 mt-1.5 border border-line/80 rounded-2xl shadow-2xl max-h-72 overflow-y-auto bg-panel/95 backdrop-blur-2xl text-ink divide-y divide-line/40 ring-1 ring-black/10">
            {dropdownFiltered.map(c => (
              <button
                key={c.Id}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); handlePickCustomer(c); }}
                className="w-full text-left px-4 py-3 transition-colors flex items-center justify-between group hover:bg-accent/[0.08] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-accent-soft text-accent flex items-center justify-center font-bold text-xs shrink-0">
                    {c.FullName ? c.FullName.charAt(0).toUpperCase() : 'KH'}
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-ink group-hover:text-accent transition-colors block truncate text-xs">{c.FullName}</span>
                    {c.Phone && <span className="text-[10px] text-ink-muted block">{formatPhoneNumber(c.Phone)}</span>}
                  </div>
                </div>
                <span className="font-mono text-accent font-bold text-[11px] shrink-0 ml-3 bg-accent-soft px-2.5 py-0.5 rounded-full border border-accent/20">
                  CIF: {c.CifKh}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <details open={compact ? undefined : true}>
      <summary className="cursor-pointer px-4 py-2 text-xs font-semibold text-ink-muted">Tìm theo CIF, họ tên, số HĐTD</summary>
      <div className="px-4 pb-4 pt-1">
      <form onSubmit={handleSearch} className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[140px]">
          <label className={`block mb-1 text-[10px] font-semibold text-ink-muted uppercase tracking-wider ${UI.labelStyle}`}>Mã CIF</label>
          <input type="text" value={searchCif} onChange={e => setSearchCif(e.target.value)}
            aria-label="Mã CIF"
            className={`w-full rounded-xl px-3 py-2 text-xs transition-colors border border-line/70 bg-surface/80 focus:border-accent ${UI.inputStyle}`} />
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className={`block mb-1 text-[10px] font-semibold text-ink-muted uppercase tracking-wider ${UI.labelStyle}`}>Họ tên Khách hàng</label>
          <input type="text" value={searchName} onChange={e => setSearchName(e.target.value)}
            aria-label="Họ tên khách hàng"
            className={`w-full rounded-xl px-3 py-2 text-xs transition-colors border border-line/70 bg-surface/80 focus:border-accent ${UI.inputStyle}`} />
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className={`block mb-1 text-[10px] font-semibold text-ink-muted uppercase tracking-wider ${UI.labelStyle}`}>Số Hợp Đồng Tín Dụng</label>
          <input type="text" value={searchContract} onChange={e => setSearchContract(e.target.value)}
            aria-label="Số hợp đồng tín dụng"
            className={`w-full rounded-xl px-3 py-2 text-xs transition-colors border border-line/70 bg-surface/80 focus:border-accent ${UI.inputStyle}`} />
        </div>
        <button type="submit" disabled={isSearching}
          className="flex items-center space-x-2 bg-accent hover:opacity-90 disabled:opacity-60 text-accent-ink font-bold px-4.5 py-2 rounded-xl transition-all shrink-0 cursor-pointer shadow-xs">
          <Search className="w-3.5 h-3.5" />
          <span>{isSearching ? 'Đang tìm...' : 'Tìm kiếm'}</span>
        </button>
        {foundCustomer && (
          <button type="button" onClick={handleClearSearch}
            className="flex items-center space-x-1 text-ink-faint hover:text-ink px-3 py-2 rounded-xl transition-colors cursor-pointer border border-line/60 bg-surface/60 hover:bg-surface">
            <X className="w-3.5 h-3.5" />
            <span>Xóa bộ lọc</span>
          </button>
        )}
      </form>
      </div>
      </details>
    </div>
  );
};
