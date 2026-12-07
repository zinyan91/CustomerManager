import { useRef, useState } from 'react';
import type { CardReportRow } from '../../lib/cardReport';
import { reportErrorMessage } from '../../lib/reports/errorMessage';
import { Input } from '../ui/Field';
import { CardReportTable } from './CardReportTable';

export function CardReportWorkspace() {
  const [report, setReport] = useState<{ name: string; rows: CardReportRow[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const load = async (file: File | null) => {
    const request = ++sequence.current;
    setReport(null);
    setError('');
    setLoading(!!file);
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File vượt 10 MB.');
      const { parseKqkdImport } = await import('../../lib/businessResult/importFiles');
      const result = parseKqkdImport(new Uint8Array(await file.arrayBuffer()), file.name);
      if (result.kind !== 'cards') throw new Error('Chọn file báo cáo thẻ có cột PRODUC PLAN và APPROVED DATE.');
      if (request === sequence.current) setReport({ name: file.name, rows: result.rows });
    } catch (err) {
      if (request === sequence.current) setError(reportErrorMessage(err));
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  };

  return (
    <section aria-label="Danh sách thẻ từ file" className="min-w-0 space-y-4 p-4">
      <label className="grid w-full gap-1 text-xs font-medium sm:w-80">
        <span>File báo cáo thẻ</span>
        <Input type="file" accept=".xlsx,.xls,.csv" className="max-w-full"
          onChange={event => void load(event.target.files?.[0] ?? null)} />
      </label>
      {loading && <p role="status" className="text-sm text-ink-muted">Đang đọc file…</p>}
      {error && <p role="alert" className="text-sm text-neg">{error}</p>}
      {report && <CardReportTable key={report.name} rows={report.rows} />}
    </section>
  );
}
