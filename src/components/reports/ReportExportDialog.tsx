import { useContext, useState } from 'react';
import { Download } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router';
import { ExportContext } from '../../context/ReportExportContext';
import { selectedReport } from '../../lib/reportTabs';
import { ReportSummaryWorkspace as ExportForm } from './ReportSummaryWorkspace';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/Dialog';

export function ReportExportDialog({ tracking, common = false, debt, disbursement }: {
  tracking: boolean; common?: boolean; debt?: string[]; disbursement?: string[];
}) {
  const registry = useContext(ExportContext);
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const center = !common || pathname.replace(/\/+$/, '') === '/hub/reports';
  const [localOpen, setLocalOpen] = useState(false);
  const requested = params.get('tab');
  const open = center ? requested === 'summary' || params.get('summary') === '1' : localOpen;
  const tab = selectedReport(requested, tracking);
  const initial = !center ? (registry?.has('staff') && tracking ? 'staff' : 'cards')
    : requested === 'summary' ? 'portfolio' : tab === 'kqkd' ? (registry?.get('kqkd')?.trend ? 'trends' : 'kqkd') : tab === 'portfolio' ? 'loans' : tab;
  const toggle = (next: boolean) => {
    if (!center) return setLocalOpen(next);
    const search = new URLSearchParams(params);
    if (next) search.set('summary', '1');
    else {
      search.delete('summary');
      if (requested === 'summary') search.set('tab', 'debt');
    }
    setParams(search, { replace: true });
  };
  if (!registry) return null;
  return <Dialog open={open} onOpenChange={toggle}>
    <DialogTrigger asChild>
      {common ? <button type="button" aria-label="Xuất báo cáo"
        className="inline-flex h-9 min-w-9 items-center justify-center gap-2 rounded-xl text-accent cursor-pointer hover:bg-accent-soft focus-visible:outline-accent">
        <Download size={18} aria-hidden="true" />
        <span className="hidden lg:inline text-menu font-semibold">Xuất báo cáo</span>
      </button> : <Button variant="secondary" leftIcon={<Download className="size-4" aria-hidden="true" />}>Xuất báo cáo</Button>}
    </DialogTrigger>
    <DialogContent size="xl" aria-describedby={undefined} className="max-h-[90dvh] overflow-hidden max-sm:max-w-[calc(100%_-_1rem)]">
      <DialogHeader className="pr-12"><DialogTitle>Xuất báo cáo</DialogTitle></DialogHeader>
      <div className="min-h-0 overflow-auto overscroll-contain p-5 max-sm:p-4">
        {open &&
          <ExportForm initial={initial} registry={registry} tracking={tracking} debt={debt} disbursement={disbursement} close={() => toggle(false)} />
        }
      </div>
    </DialogContent>
  </Dialog>;
}
