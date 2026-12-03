import { useMemo, useState } from 'react';
import { DEBT_GROUPS } from '../../lib/debtReport/groupShares';
import { formatDebtCell } from '../../lib/debtReport/tables';
import { periodLabel } from '../../lib/debtReport/transitions';
import { filterDebtCustomers, type DebtCustomerRow, type DebtHighlight, type DebtListFilter } from '../../lib/dashboard/leaderReports';
import { fmtNumber } from '../../lib/utils';
import { DataTable, type ColumnDef } from '../ui/DataTable';
import { DebtGroupSharesStrip } from '../reports/DebtGroupSharesStrip';
import { ReportFilterBar, type FilterOption } from './ReportFilterBar';

const money = (v: number) => formatDebtCell('money', v, n => fmtNumber(n, ''));

/** ↑ khi tăng nhóm so với kỳ trước; "CIC" khi giữ nhóm nhưng CIC kéo cao hơn nhóm tự phân loại (Báo cáo nợ cũng tính là xấu hơn). */
const worseMark = (r: DebtCustomerRow) => (!r.worse ? '' : (r.prevGroup ?? 1) < r.group ? ' ↑' : ' CIC');

const GROUP_TEXT: Record<number, string> = { 1: 'text-pos', 2: 'text-warn', 3: 'text-neg', 4: 'text-neg', 5: 'text-neg' };

/** Báo cáo nợ trên dashboard: bấm thẻ nhóm hoặc nút lọc để xem khách hàng từng nhóm, khách hàng chuyển nhóm xấu hơn. */
export function DashboardDebtConsole({ data }: { data: DebtHighlight }) {
  const [filter, setFilter] = useState<DebtListFilter>('all');
  const [query, setQuery] = useState('');
  const rows = useMemo(() => filterDebtCustomers(data.customers, filter, query), [data.customers, filter, query]);
  const prev = data.previousPeriod ? periodLabel(data.previousPeriod) : null;

  const options: FilterOption<DebtListFilter>[] = [
    { value: 'all', label: 'Tất cả' },
    ...DEBT_GROUPS.map(g => ({ value: g, label: `Nhóm ${g}` })),
    ...(prev ? [{ value: 'worse' as const, label: 'Chuyển nhóm xấu hơn' }] : []),
  ];

  const columns: ColumnDef<DebtCustomerRow>[] = [
    { key: 'code', label: 'Mã KH', render: r => <span className="font-mono">{r.code}</span>, width: '8rem' },
    { key: 'name', label: 'Khách hàng', render: r => r.name },
    ...(prev ? [{
      key: 'prev', label: `Nhóm ${prev}`, align: 'center' as const, width: '7rem',
      render: (r: DebtCustomerRow) => (r.prevGroup === null ? <span className="text-ink-faint">Mới</span> : r.prevGroup ?? '-'),
    }] : []),
    {
      key: 'group', label: 'Nhóm', align: 'center', width: '5rem',
      render: r => <span className={`font-bold ${GROUP_TEXT[r.group]}`}>{r.group}{worseMark(r)}</span>,
    },
    { key: 'debt', label: 'Dư nợ', align: 'right', render: r => <span className="tabular-nums">{money(r.debt)}</span> },
    { key: 'provision', label: 'TLDP phải trích', align: 'right', render: r => <span className="tabular-nums">{money(r.provision)}</span> },
  ];

  return (
    <>
      <DebtGroupSharesStrip shares={data.shares} active={typeof filter === 'number' ? filter : null} onSelect={g => setFilter(g)} />
      <ReportFilterBar label="Lọc khách hàng nợ" options={options} active={filter} onSelect={setFilter} query={query} onQuery={setQuery} />
      <DataTable
        rows={rows}
        rowKey={r => r.code}
        columns={columns}
        cardTitle={r => r.name}
        cardSubtitle={r => r.code}
        emptyText="Không có khách hàng nào phù hợp bộ lọc."
        maxHeight="26rem"
        className="border-t border-line/60"
      />
    </>
  );
}
