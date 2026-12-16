import { useLayoutEffect, type ReactNode } from 'react';
import { useReportTableHeight } from '../../hooks/useReportTableHeight';

export function ReportTableViewport({ label, children, footer, scrollKey }: {
  label: string;
  children: ReactNode;
  footer?: ReactNode;
  scrollKey?: string;
}) {
  const { tableRef, footerRef } = useReportTableHeight();
  useLayoutEffect(() => {
    if (scrollKey !== undefined && tableRef.current) tableRef.current.scrollTop = 0;
  }, [scrollKey, tableRef]);
  return (
    <div className="min-w-0">
      <div ref={tableRef} className="report-table-scroll report-table-fit bg-panel" role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      {footer && <div ref={footerRef}>{footer}</div>}
    </div>
  );
}
