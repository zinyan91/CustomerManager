import React from 'react';
import { FileText } from 'lucide-react';
import type { LoanContract } from '../../types';
import { NO_HDTD } from '../../lib/portfolioFilters';
import { filterChipClass } from '../reports/segmentClass';

export interface MasterHdtdGroup {
  masterNo: string;
  contracts: LoanContract[];
  masterContract: LoanContract | null;
  totalCreditLimit: number;
  totalKunnDisbursed: number;
  remainingLimit: number;
}

interface MasterHdtdFilterTabsProps {
  masterHdtdGroups: MasterHdtdGroup[];
  selectedMasterFilter: string;
  setSelectedMasterFilter: (filter: string) => void;
  contractsCount: number;
}

export const MasterHdtdFilterTabs: React.FC<MasterHdtdFilterTabsProps> = ({
  masterHdtdGroups,
  selectedMasterFilter,
  setSelectedMasterFilter,
  contractsCount,
}) => {
  if (masterHdtdGroups.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold text-ink-faint uppercase tracking-wider flex items-center space-x-1.5 mr-1">
          <FileText className="w-3.5 h-3.5 text-accent" />
          <span>Lọc theo HĐTD ({masterHdtdGroups.length}):</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedMasterFilter('ALL')}
            aria-pressed={selectedMasterFilter === 'ALL'}
            className={filterChipClass(selectedMasterFilter === 'ALL')}
          >
            Tất cả HĐTD ({contractsCount} KUNN)
          </button>
          {masterHdtdGroups.map(g => (
            <button
              key={g.masterNo}
              type="button"
              onClick={() => setSelectedMasterFilter(g.masterNo)}
              aria-pressed={selectedMasterFilter === g.masterNo}
              className={`${filterChipClass(selectedMasterFilter === g.masterNo)} font-mono flex items-center space-x-1.5`}
            >
              <span>{g.masterNo === NO_HDTD ? 'Chưa gán HĐTD' : g.masterNo}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-app ${
                selectedMasterFilter === g.masterNo ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent'
              }`}>
                {g.contracts.length} KUNN
              </span>
            </button>
          ))}
        </div>
      </div>

    </div>
  );
};
