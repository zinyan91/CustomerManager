import { useCallback, useEffect, useRef, useState } from 'react';
import { onReportSaved } from '../lib/reports/reportRefresh';
import { dashboardPeriods } from '../lib/disbursementReport/reportDay';
import { useAuth } from '../context/AuthContext';
import { useOptionalModules } from '../context/ModulesContext';
import { fetchOwnTeamMembership } from '../lib/api/teamApi';
import { fetchDebtReportsAPI } from '../lib/api/debtReportApi';
import { fetchDisbursementReportsAPI } from '../lib/api/disbursementReportApi';
import { fetchLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import type { OfficerNames } from '../lib/disbursementReport/officers';
import {
  debtHighlight, disbursementHighlight, type DebtHighlight, type DisbursementHighlight,
} from '../lib/dashboard/leaderReports';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import type { DisbursementReport } from '../types/disbursementReport';

/** Mỗi khối tải riêng: một báo cáo lỗi (thiếu quyền, chưa nạp) không làm mất hai khối kia. */
export interface Block<T> {
  data: T | null;
  error: string | null;
}

export interface LeaderReports {
  debt: Block<DebtHighlight>;
  disbursement: Block<DisbursementHighlight>;
  disbursementPeriods?: readonly DisbursementReport[];
  /** Tên cán bộ quản lý theo mã; lỗi thì để trống, danh sách hiện mã. */
  officers: OfficerNames;
}

const settle = async <T,>(load: () => Promise<T | null>): Promise<Block<T>> => {
  try {
    return { data: await load(), error: null };
  } catch (err) {
    return { data: null, error: reportErrorMessage(err) };
  }
};

/**
 * Báo cáo đơn vị trên dashboard của trưởng team: Báo cáo nợ và Thu nợ giải ngân kỳ mới nhất.
 * Bảng Kết quả kinh doanh tự nạp qua useBusinessResultSheet. Thành viên thường không tải gì.
 */
export function useLeaderReports(department = false) {
  const { user, role, fullName, roleLoading } = useAuth();
  const reportsDisabled = useOptionalModules()?.disabledFeatures?.includes('reports') ?? false;
  const userId = user?.id ?? '';
  const [isLeader, setIsLeader] = useState(false);
  const [reports, setReports] = useState<LeaderReports | null>(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const invalidate = useCallback(() => ++request.current, []);

  useEffect(() => {
    let cancelled = false;
    if (!userId || roleLoading) return;
    if (department || reportsDisabled || role === 'master_admin' || role === 'user_admin') {
      setIsLeader(department);
      return;
    }
    fetchOwnTeamMembership(userId, fullName ?? '')
      .then(list => { if (!cancelled) setIsLeader(list.some(m => m.TeamRole === 'leader')); })
      .catch(() => { if (!cancelled) setIsLeader(false); });
    return () => { cancelled = true; };
  }, [userId, role, fullName, roleLoading, reportsDisabled, department]);

  const load = useCallback(async () => {
    const id = invalidate();
    setLoading(true);
    const [debt, disbursement, officers, customerNames] = await Promise.all([
      settle(async () => department ? null : debtHighlight(await fetchDebtReportsAPI())),
      settle(fetchDisbursementReportsAPI),
      fetchLoanOfficersAPI().catch((): OfficerNames => ({})),
      fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
    ]);
    if (id !== request.current) return;
    const disbursementReports = dashboardPeriods(disbursement.data ?? []).map(r => ({
      ...r,
      rows: applyCustomerNames(r.rows, customerNames),
    }));
    setReports({
      debt, officers,
      disbursement: { data: disbursementHighlight(disbursementReports), error: disbursement.error },
      disbursementPeriods: department ? disbursementReports : undefined,
    });
    setLoading(false);
  }, [department, invalidate]);

  useEffect(() => {
    if (!isLeader) return;
    void load();
    const unsubscribe = onReportSaved(change => {
      if (change.kind === 'disbursement') void load();
    });
    return () => {
      invalidate();
      unsubscribe();
    };
  }, [isLeader, load, invalidate]);

  return { isLeader: isLeader && !reportsDisabled, reports, loading, reload: load };
}
