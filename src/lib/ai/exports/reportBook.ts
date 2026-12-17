import { fetchKqkdSheetAPI } from '../../api/businessResultApi';
import { fetchDebtReportsAPI } from '../../api/debtReportApi';
import { fetchDisbursementReportsAPI } from '../../api/disbursementReportApi';
import { fetchLoanOfficersAPI } from '../../api/loanOfficerApi';
import { fetchLoanTrackingPeriods, fetchLoanTrackingRows } from '../../api/loanTrackingApi';
import { fetchCustomersStrictAPI } from '../../api/customerApi';
import { buildLoanTrackingWorkbook } from '../../loanTracking/exportWorkbook';
import { normalizeCif, uniqueOfficerByCif } from '../../loanTracking/management';
import { buildKqkdWorkbook } from '../../businessResult/exportXlsx';
import { headings } from '../../businessResult/incomeExpense';
import { buildDebtReportWorkbook } from '../../debtReport/exportFiles';
import { buildDebtReportTable } from '../../debtReport/tables';
import { buildGroupSharesTable, debtGroupShares } from '../../debtReport/groupShares';
import { disbursementExportSections } from '../../disbursementReport/exportSections';
import { buildDisbursementTable, buildOfficerTable, disbursementTotals, fillMissingOfficers, summarizeByOfficer } from '../../disbursementReport/summary';
import { loadAlertSnapshot } from '../../reports/alertLoader';
import { ALERT_REPORTS, selectAlertRows } from '../../reports/alertData';
import { buildAlertExport } from '../../reports/alertExport';
import { buildLoanPortfolioTables } from '../../reports/loanPortfolioTables';
import { buildLoanPortfolioWorkbook } from '../../reports/loanPortfolioWorkbook';
import { fetchTeams } from '../../api/teamApi';
import { fetchProgress } from '../../api/loanProgressApi';
import { fetchReconciliations } from '../../api/kpiReconciliationApi';
import { reconciliationColumns } from '../../kpiReconciliationColumns';
import { tableBook, tableSheet, pickPeriod } from './tableBook';

export async function kpiBook(source: string, period: string, today: string, teamName: string) {
  const teams = (await fetchTeams()).filter(t => t.IsActive && (!teamName || t.Name === teamName));
  if (teams.length !== 1) throw new Error('Cần chọn đúng một team đang hoạt động.');
  if (source === 'tien-do') {
    const month = (period || today).slice(0,7);
    const rows = await fetchProgress(month, [], false, teams[0].Id);
    return tableBook('Tien_do_' + month,[tableSheet('Tiến độ',
      ['Khách hàng','Cán bộ','Loại hồ sơ','Kỳ hạn','Giai đoạn','Số tiền','Thẻ','Phí','Bảo hiểm'],
      rows.map(r => [r.CustomerName,r.AssigneeName ?? '',r.CaseType,r.LoanTerm,r.Stage,r.Amount,r.Cards,r.Fees,r.Insurance]))]);
  }
  const report = pickPeriod(await fetchReconciliations(teams[0].Id), r => r.month, period.slice(0,7), today);
  const tabs = (['data','scores'] as const).filter(tab => source === 'kpi' || source === 'kpi-' + tab);
  return tableBook('KPI_' + report.month, tabs.map(tab => {
    const cols = reconciliationColumns(report.labels, tab);
    return tableSheet(tab === 'data' ? 'Số liệu' : 'Điểm',cols.map(c => c.label),
      report.data.map(row => cols.map(c => row[c.index])));
  }));
}

export async function reportBook(source: string, period: string, today: string) {
  if (source === 'kqkd' || source === 'thu-chi') {
    const { version, sheet } = await fetchKqkdSheetAPI();
    if (version === null) throw new Error('Chưa có báo cáo đã lưu.');
    if (source === 'kqkd') return { name: 'KQKD_toan_bang', bytes: buildKqkdWorkbook(sheet) };
    const reports = sheet.incomeReports ?? [];
    const { day } = pickPeriod(reports, r => r.day, period, today);
    return tableBook('Thu_chi_' + day, reports.filter(r => r.day === day).map(r =>
      tableSheet(r.unit + ' ' + r.code, headings, r.rows.map(row => [row.label,...row.values]))));
  }
  if (source === 'no-nhom') {
    const r = pickPeriod(await fetchDebtReportsAPI(), item => item.period, period, today);
    return { name: 'No_nhom_' + r.period, bytes: buildDebtReportWorkbook([
      { sheetName:'Nhóm nợ',title:'Nhóm nợ ' + r.period,table:buildGroupSharesTable(debtGroupShares(r.rows)) },
      { sheetName:'Chi tiết',title:'Dư nợ ' + r.period,table:buildDebtReportTable(r.rows) },
    ]) };
  }
  if (source === 'thu-no-giai-ngan') {
    const report = pickPeriod(await fetchDisbursementReportsAPI(), r => r.period, period, today);
    const names = await fetchLoanOfficersAPI();
    const rows = fillMissingOfficers(report.rows);
    const sections = disbursementExportSections(report, buildDisbursementTable(rows,names),
      buildOfficerTable(summarizeByOfficer(rows), disbursementTotals(rows),names));
    return { name: 'Thu_no_giai_ngan_' + report.period, bytes: buildDebtReportWorkbook(sections) };
  }
  if (source === 'khoan-vay') {
    const selected = pickPeriod(await fetchLoanTrackingPeriods(), r => r.period, period, today);
    const [loans, reports, names, customers] = await Promise.all([fetchLoanTrackingRows(selected.period),
      fetchDisbursementReportsAPI(),fetchLoanOfficersAPI(),fetchCustomersStrictAPI(undefined,{ kind:'all' })]);
    const latest = reports.at(-1)?.rows ?? [];
    const codes = uniqueOfficerByCif(latest);
    const reported = new Set(latest.filter(r => r.officerCode.trim()).map(r => normalizeCif(r.customerCode)));
    for (const customer of customers) {
      const key = normalizeCif(customer.CifKh);
      if (customer.ManagerCif) codes.set(key, customer.ManagerCif);
      else if (customer.OfficerCode && !reported.has(key)) codes.set(key,customer.OfficerCode);
    }
    const rows = loans.map(row => {
      const officerCode = codes.get(normalizeCif(row.customerCode)) ?? '';
      return { ...row, officerCode, officerName: names[officerCode] ?? (officerCode || 'Chưa xác định') };
    });
    return { name:'Khoan_vay_' + selected.period, bytes:buildLoanTrackingWorkbook(rows,today) };
  }
  if (period && period !== today && period !== today.slice(0,7)) throw new Error('Danh mục và đến hạn chỉ có số liệu hiện tại.');
  const snapshot = await loadAlertSnapshot(today);
  if (source === 'danh-muc') return { name:'Danh_muc_' + today,
    bytes:buildLoanPortfolioWorkbook(buildLoanPortfolioTables({ ...snapshot, todayStr: today },'all')) };
  const rows = selectAlertRows(snapshot, { onlyGroup1:false, due:'all', search:'' });
  return tableBook(source + '_' + today, ALERT_REPORTS.filter(r => source === 'den-han' || r.id === source)
    .map(r => buildAlertExport(r.id,rows,today).sheet));
}
