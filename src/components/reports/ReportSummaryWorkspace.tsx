import { ranges, type TrendRange } from '../../lib/businessResult/trends';
import { useOptionalModules } from '../../context/ModulesContext';
import { canOpenScreen } from '../../lib/modules';
import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, ImageDown } from 'lucide-react';
import { useReportCenterController } from '../../hooks/useReportCenterController';
import { useDepositReport } from '../../hooks/useDepositReport';
import { useSavingsPortfolioFilters } from '../../hooks/useSavingsPortfolioFilters';
import { buildSavingsPortfolioWorkbook } from '../../lib/savingsPortfolioWorkbook';
import { REPORTS } from '../../lib/reports/registry';
import { DUE_BUCKET_LABELS, type DueBucketFilter } from '../../lib/reports/dueBucket';
import type { CurrentExport } from '../../lib/reports/exportReport';
import type { RateProgramKind } from '../../lib/rateQuote';
import { todayIso } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';

type Controller = ReturnType<typeof useReportCenterController>;
type Props = {
  initial: string; tracking: boolean; registry: Map<string, CurrentExport>;
  debt?: string[]; disbursement?: string[]; close: () => void;
};

function RateFields({ ctrl }: { ctrl: Controller }) {
  const { rate, setRate } = ctrl;
  const modules = useOptionalModules();
  const allowInternal = rate.kind === 'huy_dong' || (modules?.ready && canOpenScreen(modules.allowed, 'cof', modules.disabledFeatures));
  return <>
    <label className="grid gap-1.5">Loại lãi suất
      <Select value={rate.kind} onChange={e => setRate({ ...rate, kind: e.target.value as RateProgramKind, internal: false })}>
        <option value="cho_vay_ngan_han">Cho vay ngắn hạn</option>
        <option value="cho_vay_trung_dai_han">Cho vay trung và dài hạn</option>
        <option value="huy_dong">Huy động</option>
      </Select>
    </label>
    <label className="grid gap-1.5">Ngày áp dụng
      <Input required type="date" value={ctrl.period} onChange={e => ctrl.setPeriod(e.target.value)} />
    </label>
    {allowInternal && <label className="flex items-center gap-2 sm:col-span-2">
      <input type="checkbox" className="size-4 accent-accent" checked={rate.internal}
        onChange={e => setRate({ ...rate, internal: e.target.checked })} />
      {rate.kind === 'huy_dong' ? 'Kèm VOF (nội bộ)' : 'Kèm COF (nội bộ)'}
    </label>}
    <label className="grid gap-1.5">Tên nhân viên tư vấn
      <Input maxLength={60} value={rate.name} onChange={e => setRate({ ...rate, name: e.target.value })} />
    </label>
    <label className="grid gap-1.5">Số điện thoại
      <Input type="tel" maxLength={20} value={rate.phone} onChange={e => setRate({ ...rate, phone: e.target.value })} />
    </label>
  </>;
}

function DepositExport({ ctrl, close }: { ctrl: Controller; close: () => void }) {
  const report = useDepositReport();
  const today = todayIso();
  const rows = useSavingsPortfolioFilters(report.rows, report.customers, today);
  const error = report.error || rows.officersError;
  if (error) return <span role="alert" className="text-neg">{error}</span>;
  return <Button disabled={report.loading || rows.officersLoading || !rows.filtered.length || ctrl.disabled}
    loading={ctrl.exporting} onClick={async () => {
      if (await ctrl.exportSelected({ build: () => buildSavingsPortfolioWorkbook(rows.filtered, today) })) close();
    }}>Xuất báo cáo</Button>;
}

function ExportFields({ id, registry, debt, disbursement, close, onBusy }: Props & { id: string; onBusy: (busy: boolean) => void }) {
  const current = registry.get(id === 'cards' || id === 'trends' ? 'kqkd' : id);
  const ctrl = useReportCenterController(id, current, id === 'debt' ? debt : id === 'disbursement' ? disbursement : undefined);
  return <>
    <div className="grid gap-4 sm:grid-cols-2 empty:hidden">
      {id === 'rates' && <RateFields ctrl={ctrl} />}
      {id === 'trends' && <label className="grid gap-1.5 sm:col-span-2">Biến động theo
        <Select value={ctrl.trend} onChange={e => ctrl.setTrend(e.target.value as TrendRange)}>
          {Object.entries(ranges).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </label>}
      {ctrl.datedReport && <label className="grid gap-1.5 sm:col-span-2">Kỳ báo cáo
        <Select value={ctrl.period} onChange={e => ctrl.setPeriod(e.target.value)}>
          {ctrl.choices.map(d => <option key={d} value={d}>{d.split('-').reverse().join('/')}</option>)}
        </Select>
      </label>}
      {ctrl.hasFilter && <label className="grid gap-1.5 sm:col-span-2">Kỳ hạn
        <Select value={ctrl.filter} onChange={e => ctrl.setFilter(e.target.value as DueBucketFilter)}>
          <option value="all">Tất cả</option>
          {(['overdue','due','upcoming'] as const).map(k => <option key={k} value={k}>{DUE_BUCKET_LABELS[k]}</option>)}
        </Select>
      </label>}
    </div>
    <fieldset>
      <legend className="mb-2">Định dạng</legend>
      <div className="grid grid-cols-3 gap-2">
        {([['xlsx','Excel',FileSpreadsheet],['pdf','PDF',FileText],['png','PNG',ImageDown]] as const).map(([key, label, Icon]) =>
          <label key={key} className={'flex items-center justify-center gap-2 rounded-lg border p-3 cursor-pointer focus-within:ring-2 ' +
            (key === ctrl.format ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink-muted')}>
            <input className="sr-only" type="radio" name="format" value={key} checked={ctrl.format === key} onChange={() => ctrl.setFormat(key)} />
            <Icon size={17} />{label}
          </label>)}
      </div>
    </fieldset>
    {ctrl.error && <div role="alert" className="text-neg">{ctrl.error}</div>}
    <div className="flex justify-end border-t border-line pt-4">
      {id === 'huy-dong' && !current ? <DepositExport ctrl={ctrl} close={close} /> :
        <Button loading={ctrl.exporting} disabled={ctrl.disabled} leftIcon={<Download size={16} />} onClick={async () => {
          onBusy(true);
          const ok = await ctrl.exportSelected();
          onBusy(false);
          if (ok) close();
        }}>Xuất báo cáo</Button>}
    </div>
  </>;
}

export function ReportSummaryWorkspace(props: Props) {
  const modules = useOptionalModules();
  const allowRates = modules?.ready && canOpenScreen(modules.allowed, 'rate-quote', modules.disabledFeatures);
  const [selected, setId] = useState(props.initial);
  const id = selected === 'rates' && !allowRates ? 'cards' : selected;
  const [busy, setBusy] = useState(false);
  return <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-medium">
    <label className="grid gap-1.5">Báo cáo cần xuất
      <Select value={id} onChange={e => setId(e.target.value)}>
        {props.tracking && props.registry.has('staff') && <option value="staff">Danh sách nhân sự</option>}
        <option value="cards">Kết quả kinh doanh · Thẻ KPI</option>
        <option value="trends">Kết quả kinh doanh · Biểu đồ biến động</option>
        <option value="kqkd">Kết quả kinh doanh · Bảng chi tiết</option>
        {allowRates && <option value="rates">Lãi suất</option>}
        <option value="huy-dong">Báo cáo huy động</option>
        <option value="thu-chi">Thu nhập và chi phí</option>
        <option value="debt">Báo cáo nợ</option>
        <option value="disbursement">Thu nợ giải ngân</option>
        {props.tracking && <option value="loan-tracking">Theo dõi khoản vay và lãi suất</option>}
        <option value="loans">Danh mục đang vay · Theo nhóm nợ</option>
        {props.registry.has('alerts') && <option value="alerts">Theo dõi đến hạn · Đang xem</option>}
        {REPORTS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </Select>
    </label>
    <ExportFields key={id + String(modules?.disabledFeatures.includes('cof'))} {...props} id={id} onBusy={setBusy} />
  </fieldset>;
}
