import { STAFF_POSITIONS, staffGroup, type LoanOfficer, type StaffGroup } from './disbursementReport/officers';
import { accountJobTitle, type AdminUser } from './userAdmin';
import { headerRow, ST, textCell } from './reports/sheetStyles';
import { buildMultiSheetXlsx, type XlsxSheet } from './xlsxWriter';

export const staffLabels = { business: 'Nhân sự kinh doanh', transactions: 'Nhân sự quầy' };

type Account = Pick<AdminUser, 'id' | 'employeeCode' | 'role' | 'rboLevel'>;

export function staffDirectory(officers: readonly LoanOfficer[], accounts: readonly Account[]) {
  const byId = new Map(accounts.map(account => [account.id, account]));
  return officers.map(officer => {
    const account = officer.userId ? byId.get(officer.userId) : undefined;
    const title = account && accountJobTitle(account);
    return {
      officer,
      group: title ? 'business' as const : staffGroup(officer.position),
      employeeCode: officer.userId ? account?.employeeCode : officer.employeeCode,
      position: title || (officer.position && STAFF_POSITIONS[officer.position]),
    };
  });
}

export function staffSheets(directory: ReturnType<typeof staffDirectory>): XlsxSheet[] {
  return (Object.keys(staffLabels) as StaffGroup[]).map(group => ({
    name: staffLabels[group],
    colWidths: [8, 18, 36, 20, 52],
    freeze: { rows: 1, cols: 0 },
    rows: [
      headerRow(['STT', 'Mã cán bộ', 'Họ tên', 'Mã nhân sự', 'Chức danh']),
      ...directory.filter(row => row.group === group).map(({ officer, employeeCode, position }, i) => [
        { value: i + 1, numeric: true, style: ST.center },
        textCell(officer.code), textCell(officer.name), textCell(employeeCode), textCell(position),
      ]),
    ],
  }));
}

export function staffWorkbook(directory: ReturnType<typeof staffDirectory>) {
  return buildMultiSheetXlsx(staffSheets(directory));
}
