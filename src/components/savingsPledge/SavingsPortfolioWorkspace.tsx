import { DepositMovementCards } from '../reports/DepositMovementCards';
import { WorkspaceExport } from '../reports/WorkspaceExport';
import type { Customer, SavingsBook } from '../../types';
import type { SavingsPortfolioRow } from '../../lib/savingsPortfolio';
import { currentSavingsBalance } from '../../lib/savingsPortfolioReport';
import { buildSavingsPortfolioWorkbook } from '../../lib/savingsPortfolioWorkbook';
import { useSavingsPortfolioFilters } from '../../hooks/useSavingsPortfolioFilters';
import { downloadBytes } from '../../lib/xlsExport';
import { MIME_XLSX } from '../../lib/xlsxWriter';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { EmptyState } from '../ui/FeedbackStates';
import { SavingsBookTable } from './SavingsBookTable';
import { LoanDateCards } from '../reports/LoanDateCards';
import { LoanTrackingDateLegend } from '../reports/LoanTrackingDateCell';

interface Props {
  rows: SavingsPortfolioRow[];
  customers: Customer[];
  period: string | null;
  today: string;
  selectedId: number | null;
  maturityCards?: boolean;
  previousPeriod?: string;
  onSelect?: (book: SavingsBook) => void;
}

export function SavingsPortfolioWorkspace({ rows, customers, period, today, selectedId, onSelect, maturityCards, previousPeriod }: Props) {
  const filter = useSavingsPortfolioFilters(rows, customers, maturityCards ? today : undefined);
  const total = filter.filtered.reduce((sum, row) => sum + currentSavingsBalance(row), 0);
  const exportExcel = () => downloadBytes(buildSavingsPortfolioWorkbook(filter.filtered, today),
    `So-tiet-kiem${period ? `-${period}` : ''}.xlsx`, MIME_XLSX);

  return <div className="min-w-0">
    <div className="workspace-toolbar flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
      <label className="grid min-w-0 w-full max-w-72 gap-1 text-xs">
        <span>Tìm tên KH, CIF hoặc số tài khoản</span>
        <Input type="search" value={filter.query} onChange={event => filter.search(event.target.value)} />
      </label>
      <label className="grid min-w-0 w-full max-w-64 gap-1 text-xs">
        <span>Cán bộ quản lý</span>
        <Select value={filter.officer ?? '*'} disabled={filter.officersLoading}
          onChange={event => filter.selectOfficer(event.target.value === '*' ? null : event.target.value)}>
          <option value="*">Tất cả cán bộ</option>
          {filter.groups.map(group => <option key={group.key} value={group.key}>
            {group.code ? `${group.name} (${group.code})` : group.name} · {group.count}
          </option>)}
        </Select>
      </label>
      <WorkspaceExport id="huy-dong" source={{ build: filter.filtered.length && !filter.officersLoading ? () => buildSavingsPortfolioWorkbook(filter.filtered, today) : undefined }}>
<Button type="button" size="sm" variant="secondary" disabled={!filter.filtered.length || filter.officersLoading}
        onClick={exportExcel}>Xuất Excel</Button>
</WorkspaceExport>
    </div>
    {previousPeriod && period && <DepositMovementCards rows={filter.matched} active={filter.kind}
      onSelect={filter.selectKind} from={previousPeriod} to={period} />}
    {maturityCards && <div className="pt-3 bg-surface"><LoanDateCards deposits groups={filter.buckets}
      active={filter.bucket} onSelect={filter.selectBucket} /></div>}
    {filter.officersError && <p role="alert" className="px-4 py-2 text-xs text-neg">{filter.officersError}</p>}
    {filter.visible.length ? <>
      {!maturityCards && <div className="pt-3"><LoanTrackingDateLegend /></div>}
      <SavingsBookTable rows={filter.visible} total={total} period={period} today={today} selectedId={selectedId} onSelect={onSelect} />
      {filter.pages > 1 && <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3 text-xs">
        <span className="tabular-nums">{filter.start + 1}–{filter.start + filter.visible.length} / {filter.filtered.length}</span>
        <Button size="sm" variant="secondary" disabled={filter.current === 0}
          onClick={() => filter.setPage(filter.current - 1)}>Trang trước</Button>
        <Button size="sm" variant="secondary" disabled={filter.current + 1 >= filter.pages}
          onClick={() => filter.setPage(filter.current + 1)}>Trang sau</Button>
      </div>}
    </> : <EmptyState title="Không tìm thấy sổ tiết kiệm" />}
  </div>;
}
