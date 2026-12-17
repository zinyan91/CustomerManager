import { loansByDateBucket } from '../../lib/loanTracking/management';
import { todayIso } from '../../lib/utils';
import { LoanDateCards } from '../reports/LoanDateCards';
import { useState } from 'react';
import type { useAiLoanTrackingImport } from '../../hooks/useAiLoanTrackingImport';
import { loanDateLabel } from '../../lib/loanTracking/exportWorkbook';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function AiLoanTrackingImportCard({ state }: { state: ReturnType<typeof useAiLoanTrackingImport> }) {
  const [confirmReplace, setConfirmReplace] = useState(false);
  const { draft, saved, saving, error, save } = state;
  if (!draft) return null;
  const day = loanDateLabel(draft.period);
  return (
    <section aria-label="Xem trước báo cáo khoản vay" className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
      <h3 className="font-semibold text-ink">Theo dõi khoản vay và lãi suất</h3>
      <p className="break-all text-xs text-ink-muted">{draft.filenames.join(', ')}</p>
      <p>Ngày nạp {day} · {draft.rows.length.toLocaleString('vi-VN')} khoản vay</p>
      <LoanDateCards groups={loansByDateBucket(draft.rows, todayIso())} active={null} />
      {error && <p role="alert" className="text-neg">{error}</p>}
      {saved ? <p role="status" className="text-pos">Đã lưu vào báo cáo.</p> : (
        <Button size="sm" loading={saving} onClick={() => draft.previousUpload ? setConfirmReplace(true) : void save()}>
          {draft.previousUpload ? 'Nạp lại báo cáo' : 'Lưu vào báo cáo'}
        </Button>
      )}
      <ConfirmDialog open={confirmReplace} title="Nạp lại báo cáo khoản vay"
        message={`Thay báo cáo khoản vay đã nạp ngày ${day} bằng dữ liệu từ tệp vừa gửi?`}
        confirmText="Nạp lại" onCancel={() => setConfirmReplace(false)}
        onConfirm={() => { setConfirmReplace(false); void save(); }} />
    </section>
  );
}
