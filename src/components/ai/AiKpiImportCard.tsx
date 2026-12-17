import { useState } from 'react';
import type { useAiKpiImport } from '../../hooks/useAiKpiImport';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const monthLabel = (month: string) => month.split('-').reverse().join('/');

export function AiKpiImportCard({ state }: { state: ReturnType<typeof useAiKpiImport> }) {
  const [confirm, setConfirm] = useState(false);
  const { draft, saving, saved, save, error } = state;
  if (!draft) return null;
  const replace = draft.existing.length > 0;
  return <section className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
    <h3 className="font-semibold text-ink">KPI Nguyễn Ảnh Thủ · {draft.team.Name}</h3>
    {draft.reports.map(item => <p key={item.month}>{monthLabel(item.month)} · {item.data.length} nhân sự</p>)}
    {error && <p role="alert" className="text-neg">{error}</p>}
    {saved ? <p role="status" className="text-pos">Đã lưu vào Team &amp; KPI.</p> :
      <Button size="sm" loading={saving} onClick={() => replace ? setConfirm(true) : void save()}>
        {replace ? 'Nạp lại báo cáo' : 'Lưu vào báo cáo'}
      </Button>}
    <ConfirmDialog open={confirm} title="Nạp lại báo cáo KPI"
      message={'Thay dữ liệu KPI đã lưu của các kỳ ' + draft.existing.map(monthLabel).join(', ') + '?'}
      confirmText="Nạp lại" onCancel={() => setConfirm(false)}
      onConfirm={() => { setConfirm(false); void save(); }} />
  </section>;
}
