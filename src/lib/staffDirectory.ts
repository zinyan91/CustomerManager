import { STAFF_POSITIONS, staffGroup, type LoanOfficer, type StaffGroup, type StaffPosition } from './disbursementReport/officers';
import type { AdminUser } from './userAdmin';
import { headerRow, ST, textCell } from './reports/sheetStyles';
import { buildMultiSheetXlsx, type XlsxSheet } from './xlsxWriter';

export const staffLabels = { business: 'Nhân sự kinh doanh', transactions: 'Nhân sự quầy' };

type Account = Pick<AdminUser, 'id' | 'employeeCode' | 'role' | 'rboLevel'>;

export const staffRoles = {
  RBO: ['rbo_staff', 'rbo_specialist'],
  SRBO: ['srbo'],
  PFC: ['pfc'],
  GDV: ['controller', 'teller_cashier'],
} satisfies Record<string, StaffPosition[]>;

export type StaffRole = keyof typeof staffRoles;
export function staffLevels(role: StaffRole | ''): number[] {
  return role === 'RBO' ? [1, 2, 3, 4, 5, 6] : role === 'PFC' ? [1, 2, 3] : [];
}

export function staffGrade(officer: Pick<LoanOfficer, 'position' | 'level' | 'useAccountLevel'>, account?: Account) {
  const positionId = officer.position || accountPosition(account);
  const role = roleForPosition(positionId);
  const inherited = role === 'RBO' && account?.role === 'user' && officer.useAccountLevel !== false;
  const candidate = officer.level ?? (inherited ? account.rboLevel : null);
  const level = candidate != null && staffLevels(role).includes(candidate) ? candidate : null;
  return { positionId, role, level };
}
export const roles = Object.keys(staffRoles) as StaffRole[];

export function roleForPosition(position: StaffPosition | '') {
  return roles.find(role => staffRoles[role].some(id => id === position)) ?? '';
}

export function accountPosition(account?: Account): StaffPosition | '' {
  if (account?.role === 'user_admin') return 'srbo';
  const level = account?.rboLevel;
  if (account?.role !== 'user' || !level || !staffLevels('RBO').includes(level)) return '';
  return level <= 3 ? 'rbo_staff' : 'rbo_specialist';
}

export function staffDirectory(officers: readonly LoanOfficer[], accounts: readonly Account[]) {
  const byId = new Map(accounts.map(account => [account.id, account]));
  return officers.map(officer => {
    const account = officer.userId ? byId.get(officer.userId) : undefined;
    const grade = staffGrade(officer, account);
    const { positionId } = grade;
    return {
      officer,
      group: staffGroup(positionId || null),
      ...grade,
      employeeCode: officer.employeeCode ?? account?.employeeCode,
      position: positionId && STAFF_POSITIONS[positionId],
    };
  });
}

export function staffSheets(directory: ReturnType<typeof staffDirectory>): XlsxSheet[] {
  return (Object.keys(staffLabels) as StaffGroup[]).map(group => ({
    name: staffLabels[group],
    colWidths: [8, 18, 36, 20, 52, 14],
    freeze: { rows: 1, cols: 0 },
    rows: [
      headerRow(['STT', 'Mã cán bộ', 'Họ tên', 'Mã nhân sự', 'Chức danh', 'Vai trò']),
      ...directory.filter(row => row.group === group).map(({ officer, employeeCode, position, role, level }, i) => [
        { value: i + 1, numeric: true, style: ST.center },
        textCell(officer.code), textCell(officer.name), textCell(employeeCode), textCell(position), textCell(level == null ? role : `${role}${level}`),
      ]),
    ],
  }));
}

export function staffWorkbook(directory: ReturnType<typeof staffDirectory>) {
  return buildMultiSheetXlsx(staffSheets(directory));
}
