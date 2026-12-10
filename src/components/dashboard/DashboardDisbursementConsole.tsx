import { useMemo, useState } from 'react';
import type { DisbursementRow } from '../../types/disbursementReport';
import type { DisbursementHighlight } from '../../lib/dashboard/leaderReports';
import { formatDebtCell } from '../../lib/debtReport/tables';
import {
  DISBURSEMENT_FILTER_LABELS, disbursementTotals, filterDisbursementRows, NO_OFFICER, summarizeByOfficer,
  type DisbursementFilter,
} from '../../lib/disbursementReport/summary';
import { officerName, type OfficerNames } from '../../lib/disbursementReport/officers';
import { fmtDate, fmtNumber } from '../../lib/utils';
import { DataTable, type ColumnDef } from '../ui/DataTable';
import { Select } from '../ui/Field';
import { KpiCard } from '../ui/KpiCard';
import { ReportFilterBar, type FilterOption } from './ReportFilterBar';

const money = (v: number) => formatDebtCell('money', v, n => fmtNumber(n, ''));

type Row = DisbursementRow & { key: number };

/** Thu nợ giải ngân trên dashboard: thẻ tổng, lọc theo biến động và cán bộ quản lý, danh sách từng khoản vay. */
export function DashboardDisbursementConsole({ data, officers, namesOnly = false }: { data: DisbursementHighlight; officers: OfficerNames; namesOnly?: boolean }) {
  const [filter, setFilter] = useState<DisbursementFilter>('disbursed');
  const [officer, setOfficer] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const all = useMemo<Row[]>(() => data.rows.map((r, key) => ({ ...r, key })), [data.rows]);
  const byOfficer = useMemo(() => filterDisbursementRows(all, { filter: 'all', query: '', officer, names: officers }), [all, officer, officers]);
  const rows = useMemo(() => filterDisbursementRows(all, { filter, query, officer, names: officers }), [all, filter, query, officer, officers]);
  const totals = officer === null ? data.totals : disbursementTotals(byOfficer);
  const officerOptions = useMemo(() => summarizeByOfficer(data.rows).map(s => ({
    value: s.officerCode,
    label: namesOnly ? (officers[s.officerCode] ?? 'Chưa xác định') :
      s.officerCode === NO_OFFICER || !officers[s.officerCode] ? s.officerCode : `${officers[s.officerCode]} (${s.officerCode})`,
  })), [data.rows, officers, namesOnly]);

  const options: FilterOption<DisbursementFilter>[] = (Object.keys(DISBURSEMENT_FILTER_LABELS) as DisbursementFilter[])
    .map(f => ({ value: f, label: DISBURSEMENT_FILTER_LABELS[f] }));

  const columns: ColumnDef<Row>[] = [
    { key: 'code', label: 'Mã KH', render: r => <span className="font-mono">{r.customerCode}</span>, width: '8rem' },
    { key: 'name', label: 'Khách hàng', render: r => r.customerName },
    { key: 'officer', label: 'Cán bộ QL', render: r => namesOnly ? (officers[r.officerCode] ?? '—') :
      (r.officerCode ? officerName(r.officerCode, officers) : <span className="text-ink-faint">{NO_OFFICER}</span>) },
    { key: 'open', label: 'Ngày giải ngân', align: 'center', render: r => (r.openDate ? fmtDate(r.openDate) : '-') },
    { key: 'opening', label: 'Đầu kỳ', align: 'right', render: r => <span className="tabular-nums">{money(r.openingBalance)}</span> },
    { key: 'disbursed', label: 'Giải ngân', align: 'right', render: r => <span className="tabular-nums text-pos">{money(r.disbursed)}</span> },
    { key: 'collected', label: 'Thu nợ', align: 'right', render: r => <span className="tabular-nums text-warn">{money(r.collected)}</span> },
    { key: 'closing', label: 'Cuối kỳ', align: 'right', render: r => <span className="tabular-nums font-semibold">{money(r.closingBalance)}</span> },
  ];

  const pick = (f: DisbursementFilter) => () => setFilter(f);
  return (
    <>
      <div role="group" aria-label="Số liệu thu nợ giải ngân" className="grid grid-cols-2 gap-3 p-4 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard hue="debt" label="Dư nợ đầu kỳ" value={money(totals.openingBalance)} onClick={pick('all')} />
        <KpiCard hue="pos" label="Giải ngân" value={money(totals.disbursed)} onClick={pick('disbursed')} className={filter === 'disbursed' ? 'outline outline-2 outline-offset-2 outline-accent' : ''} />
        <KpiCard hue="warn" label="Thu nợ" value={money(totals.collected)} onClick={pick('collected')} className={filter === 'collected' ? 'outline outline-2 outline-offset-2 outline-accent' : ''} />
        <KpiCard hue="accent" label="Tất toán" value={`${fmtNumber(totals.settledLoans, '0')} khoản`} onClick={pick('settled')} className={filter === 'settled' ? 'outline outline-2 outline-offset-2 outline-accent' : ''} />
        <KpiCard hue="accent" label="Dư nợ cuối kỳ" value={money(totals.closingBalance)} subtext={`${totals.customers} KH`} onClick={pick('all')} />
      </div>
      <ReportFilterBar
        label="Lọc khoản vay"
        options={options}
        active={filter}
        onSelect={setFilter}
        query={query}
        onQuery={setQuery}
        extra={(
          <Select aria-label="Cán bộ quản lý" value={officer ?? ''} onChange={e => setOfficer(e.target.value || null)} className="w-full sm:w-56">
            <option value="">Tất cả cán bộ</option>
            {officerOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        )}
      />
      <DataTable
        rows={rows}
        rowKey={r => r.key}
        columns={columns}
        cardTitle={r => r.customerName}
        cardSubtitle={r => r.customerCode}
        emptyText="Không có khoản vay nào phù hợp bộ lọc."
        maxHeight="26rem"
        className="border-t border-line/60"
      />
    </>
  );
}
