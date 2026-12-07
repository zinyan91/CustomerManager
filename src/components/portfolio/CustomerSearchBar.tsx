import React from 'react';
import { Search, X } from 'lucide-react';
import type { Customer } from '../../types';
import { UI } from '../../lib/uiClasses';

interface CustomerSearchBarProps {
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
    <div data-workspace-panel className="workspace-toolbar border-b border-line bg-panel">
      <details>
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
          className="flex items-center space-x-2 bg-accent hover:opacity-90 disabled:opacity-60 text-accent-ink font-bold px-4.5 py-2 rounded-xl transition-opacity shrink-0 cursor-pointer shadow-xs">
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
