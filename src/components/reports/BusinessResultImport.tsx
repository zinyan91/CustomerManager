import { useState, type FormEvent } from 'react';
import type { KqkdSheet } from '../../types/businessResult';
import { todayIso } from '../../lib/utils';
import { importDateLabel, parseKqkdImport, type KqkdImportFile } from '../../lib/businessResult/importFiles';
import { applyKqkdImport, IMPORT_METRICS, previewKqkdImport, type CardImportMode } from '../../lib/businessResult/importPeriods';
import { reportErrorMessage } from '../../lib/reports/errorMessage';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';

type Preview = ReturnType<typeof previewKqkdImport>;
type Metric = keyof typeof IMPORT_METRICS;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });

interface Props {
  sheet: KqkdSheet;
  onApply: (transform: (current: KqkdSheet) => KqkdSheet) => void;
  onClose: () => void;
}

export function BusinessResultImport({ sheet, onApply, onClose }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [day, setDay] = useState('');
  const [cardMode, setCardMode] = useState<CardImportMode | ''>('');
  const [parsed, setParsed] = useState<KqkdImportFile[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasCards = parsed?.some(file => file.kind === 'cards');

  const load = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !files.length) return;
    setBusy(true);
    setPreview(null);
    setError('');
    try {
      const reports = parsed ?? await Promise.all(files.map(async file => {
        if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name}: file vượt 10 MB.`);
        return parseKqkdImport(new Uint8Array(await file.arrayBuffer()), file.name);
      }));
      setParsed(reports);
      const deposit = reports.find(file => file.kind === 'deposit');
      const selectedDay = day || deposit?.day || '';
      if (!day && selectedDay) setDay(selectedDay);
      if (selectedDay > todayIso()) throw new Error('Ngày chốt số liệu không được sau hôm nay.');
      setPreview(previewKqkdImport(sheet, selectedDay, reports, cardMode || null));
    } catch (error) {
      setError(reportErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!preview || !parsed || (hasCards && !cardMode)) return;
    onApply(current => {
      const latest = previewKqkdImport(current, day, parsed, cardMode || null);
      return applyKqkdImport(current, day, latest.values);
    });
  };

  return (
    <section aria-label="Nhập số liệu kinh doanh" className="space-y-3 px-4 py-3">
      <form onSubmit={load} className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 gap-1 text-xs font-medium">
          <span>File Dư nợ, Huy động, SLKH hoặc Thẻ</span>
          <Input type="file" accept=".csv,.xlsx,.xls" multiple disabled={busy} className="max-w-full"
            onChange={event => {
              setFiles(Array.from(event.target.files ?? []));
              setParsed(null);
              setPreview(null);
              setError('');
            }} />
        </label>
        <label className="grid gap-1 text-xs font-medium">
          <span>Ngày chốt số liệu</span>
          <Input type="date" max={todayIso()} value={day} disabled={busy} onChange={event => {
            setDay(event.target.value);
            setPreview(null);
          }} />
        </label>
        {hasCards && (
          <label className="grid gap-1 text-xs font-medium">
            <span>Cách đếm thẻ tín dụng</span>
            <Select value={cardMode} disabled={busy} onChange={event => {
              setCardMode(event.target.value as CardImportMode | '');
              setPreview(null);
            }}>
              <option value="">Chọn cách đếm</option>
              <option value="new">Số cũ + thẻ duyệt mới</option>
              <option value="snapshot">Tổng thẻ trong file</option>
            </Select>
          </label>
        )}
        <Button type="submit" size="sm" variant="secondary" loading={busy} disabled={!files.length}>Xem trước</Button>
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onClose}>Đóng</Button>
      </form>
      {error && <p role="alert" className="text-sm text-neg">{error}</p>}
      {preview && (
        <>
          {preview.unknownCardPlans.length > 0 && <p role="status" className="text-sm text-warn">Chưa tính các mã thẻ ngoài danh mục tín dụng: {preview.unknownCardPlans.join(', ')}.</p>}
          {Object.keys(preview.values).length > 0 && (
            <div className="overflow-x-auto">
              <table aria-label="Xem trước chỉ tiêu KQKD" className="w-full text-xs">
                <thead className="border-b border-line bg-panel-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left">Chỉ tiêu</th>
                    <th scope="col" className="px-3 py-2 text-right">Kỳ trước</th>
                    <th scope="col" className="px-3 py-2 text-right">Mới</th>
                    <th scope="col" className="px-3 py-2 text-right">{importDateLabel(day)}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(Object.entries(preview.values) as [Metric, number][]).map(([metric, value]) => {
                    const previous = preview.base[metric];
                    return (
                      <tr key={metric}>
                        <th scope="row" className="px-3 py-2 text-left font-medium">
                          {IMPORT_METRICS[metric]}{metric !== 'soKh' && metric !== 'the' && <span className="text-ink-muted"> (triệu đồng)</span>}
                        </th>
                        <td className="px-3 py-2 text-right tabular-nums">{previous ? `${number.format(previous.old)} (${importDateLabel(previous.day)})` : '—'}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{previous ? number.format(previous.newCount) : '—'}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{number.format(value)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Button size="sm" onClick={apply} disabled={!!hasCards && !cardMode}>Áp dụng vào bảng</Button>
        </>
      )}
    </section>
  );
}
