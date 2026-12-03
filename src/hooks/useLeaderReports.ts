import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchOwnTeamMembership } from '../lib/api/teamApi';
import { fetchDebtReportsAPI } from '../lib/api/debtReportApi';
import { fetchDisbursementReportsAPI } from '../lib/api/disbursementReportApi';
import { fetchKqkdSheetAPI } from '../lib/api/businessResultApi';
import {
  debtHighlight, disbursementHighlight, kqkdAsOf, type DebtHighlight, type DisbursementHighlight,
} from '../lib/dashboard/leaderReports';
import type { KqkdSheet } from '../types/businessResult';
import { reportErrorMessage } from '../lib/reports/errorMessage';

/** Mỗi khối tải riêng: một báo cáo lỗi (thiếu quyền, chưa nạp) không làm mất hai khối kia. */
export interface Block<T> {
  data: T | null;
  error: string | null;
}

export interface LeaderReports {
  debt: Block<DebtHighlight>;
  disbursement: Block<DisbursementHighlight>;
  /** Bảng Kết quả kinh doanh đầy đủ (chế độ xem) và mốc số liệu gần nhất. */
  kqkd: Block<{ sheet: KqkdSheet; asOf: string | null }>;
}

const settle = async <T,>(load: () => Promise<T | null>): Promise<Block<T>> => {
  try {
    return { data: await load(), error: null };
  } catch (err) {
    return { data: null, error: reportErrorMessage(err) };
  }
};

/**
 * Báo cáo đơn vị trên dashboard của trưởng team (và admin): Báo cáo nợ, Thu nợ giải ngân, Kết quả kinh doanh
 * ở kỳ mới nhất. Thành viên thường không tải gì.
 */
export function useLeaderReports() {
  const { user, isAdmin, fullName, roleLoading } = useAuth();
  const userId = user?.id ?? '';
  const [isLeader, setIsLeader] = useState(false);
  const [reports, setReports] = useState<LeaderReports | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userId || roleLoading) return;
    if (isAdmin) {
      setIsLeader(true);
      return;
    }
    fetchOwnTeamMembership(userId, fullName ?? '')
      .then(list => { if (!cancelled) setIsLeader(list.some(m => m.TeamRole === 'leader')); })
      .catch(() => { if (!cancelled) setIsLeader(false); });
    return () => { cancelled = true; };
  }, [userId, isAdmin, fullName, roleLoading]);

  const load = useCallback(async () => {
    setLoading(true);
    const [debt, disbursement, kqkd] = await Promise.all([
      settle(async () => debtHighlight(await fetchDebtReportsAPI())),
      settle(async () => disbursementHighlight(await fetchDisbursementReportsAPI())),
      settle(async () => {
        const { sheet } = await fetchKqkdSheetAPI();
        return { sheet, asOf: kqkdAsOf(sheet) };
      }),
    ]);
    setReports({ debt, disbursement, kqkd });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isLeader) void load();
  }, [isLeader, load]);

  return { isLeader, reports, loading, reload: load };
}
