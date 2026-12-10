import { useState } from 'react';
import type { KqkdSheet } from '../types/businessResult';
import type { DisbursementReport } from '../types/disbursementReport';
import { buildKqkdPrintHtml } from '../lib/businessResult/exportPrint';
import { buildKqkdWorkbook } from '../lib/businessResult/exportXlsx';
import { buildDebtReportPrintHtml, buildDebtReportWorkbook } from '../lib/debtReport/exportFiles';
import { disbursementExportSections } from '../lib/disbursementReport/exportSections';
import type { OfficerNames } from '../lib/disbursementReport/officers';
import { buildDisbursementTable, buildOfficerTable, disbursementTotals, fillMissingOfficers, summarizeByOfficer } from '../lib/disbursementReport/summary';
import { printHtmlDoc } from '../lib/printHtmlDoc';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { fmtNumber } from '../lib/utils';
import { downloadBytes } from '../lib/xlsExport';
import { MIME_XLSX } from '../lib/xlsxWriter';

type ChatReport = { sheet: KqkdSheet } | { disbursement: DisbursementReport; officerNames: OfficerNames };

export function useChatReportExport() {
  const [error, setError] = useState('');

  function exportReport(report: ChatReport, format: 'xlsx' | 'pdf') {
    setError('');
    try {
      const file = 'sheet' in report ? 'Ket_qua_kinh_doanh' : `Thu_no_giai_ngan_${report.disbursement.period}`;
      if ('sheet' in report) {
        if (format === 'xlsx') downloadBytes(buildKqkdWorkbook(report.sheet), `${file}.xlsx`, MIME_XLSX);
        else if (!printHtmlDoc(buildKqkdPrintHtml(report.sheet), file)) throw new Error('Không mở được hộp thoại in PDF.');
        return;
      }
      const rows = fillMissingOfficers(report.disbursement.rows);
      const sections = disbursementExportSections(
        report.disbursement,
        buildDisbursementTable(rows, report.officerNames),
        buildOfficerTable(summarizeByOfficer(rows), disbursementTotals(rows), report.officerNames),
      );
      if (format === 'xlsx') downloadBytes(buildDebtReportWorkbook(sections), `${file}.xlsx`, MIME_XLSX);
      else if (!printHtmlDoc(buildDebtReportPrintHtml(sections, value => fmtNumber(value, '')), file)) {
        throw new Error('Không mở được hộp thoại in PDF.');
      }
    } catch (cause) {
      setError(reportErrorMessage(cause));
    }
  }

  return { error, exportReport };
}
