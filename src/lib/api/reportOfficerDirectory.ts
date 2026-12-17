import type { DepartmentDebtImport } from '../../types/businessResult';
import { supabase } from '../supabase';
import { allPages } from './paging';
import { fetchDisbursementReportsAPI } from './disbursementReportApi';
import { listLoanOfficersAPI } from './loanOfficerApi';
import { officerDirectory } from '../loanTracking/officeDirectory';

export async function loadOfficerDirectory(cutoff?: string) {
  const [customers, staff, roles, imports, transactions] = await Promise.all([
    allPages<Parameters<typeof officerDirectory>[0][number]>((from, to) =>
      supabase.from('Customers').select('CifKh, ManagerCif, OfficerCode, OwnerId, ArchivedAt').order('Id').range(from, to)),
    listLoanOfficersAPI(),
    allPages<Parameters<typeof officerDirectory>[2][number]>((from, to) =>
      supabase.from('UserRoles').select('UserId, FullName, Role').order('UserId').range(from, to)),
    allPages<{ Period: string; Rows: DepartmentDebtImport['rows'] }>((from, to) =>
      supabase.from('KqkdDepartmentDebt').select('Period, Rows').order('Period').range(from, to)),
    fetchDisbursementReportsAPI(),
  ]);
  return officerDirectory(customers, staff, roles,
    imports.map(r => ({ period: r.Period, rows: r.Rows })), transactions, cutoff);
}
