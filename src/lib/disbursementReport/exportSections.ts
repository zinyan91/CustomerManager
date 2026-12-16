import type { DisbursementReport } from '../../types/disbursementReport';
import type { DebtExportSection } from '../debtReport/exportFiles';
import type { DebtTable } from '../debtReport/tables';
import { disbursementPeriodLabel } from './periodLabel';

export function disbursementExportSections(
  report: DisbursementReport,
  detail: DebtTable,
  byOfficer: DebtTable,
  filterNote = '',
): DebtExportSection[] {
  const label = disbursementPeriodLabel(report.period, report.fileName);
  const sheetLabel = label.replaceAll('/', '-');
  return [
    { sheetName: `Thu no giai ngan ${sheetLabel}`, title: `Thu nợ giải ngân ${label}${filterNote}`, table: detail },
    { sheetName: `Theo can bo ${sheetLabel}`, title: `Thu nợ giải ngân ${label} theo cán bộ quản lý`, table: byOfficer },
  ];
}
