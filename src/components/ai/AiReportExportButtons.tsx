import { Button } from '../ui/Button';

export function AiReportExportButtons({ onExport, error, disabled }: {
  onExport: (format: 'xlsx' | 'pdf') => void;
  error: string;
  disabled?: boolean;
}) {
  return (
    <>
      <Button size="sm" variant="secondary" disabled={disabled} onClick={() => onExport('xlsx')}>Xuất Excel</Button>
      <Button size="sm" variant="secondary" disabled={disabled} onClick={() => onExport('pdf')}>Xuất PDF</Button>
      {error && <p role="alert" className="basis-full text-neg">{error}</p>}
    </>
  );
}
