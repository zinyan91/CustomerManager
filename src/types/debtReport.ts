/**
 * Báo cáo nợ theo tháng ("DS NỢ NHÓM Tx") do hệ thống ngân hàng xuất ra, người dùng nạp lên Trung tâm báo cáo.
 * Chỉ giữ các cột được tô vàng trong file gốc.
 */

export interface DebtReportRow {
  customerCode: string;
  customerName: string;
  /** Nhóm nợ tự phân loại. */
  selfGroup: number | null;
  /** Nhóm nợ tham chiếu CIC: nhóm cuối cùng dùng để trích lập dự phòng. */
  cicGroup: number | null;
  /** Tổng dư nợ nội bảng. */
  totalDebt: number;
  /** Tổng TLDP cụ thể phải trích tháng này. */
  provisionThisMonth: number;
  /** Tổng TLDP đã trích tháng trước. */
  provisionLastMonth: number;
  /** (Hoàn)/Bổ sung: số âm là hoàn nhập. */
  provisionDelta: number;
  /** Tên TCTD có nhóm nợ cao hơn. */
  higherGroupLender: string;
  /** Kỳ tự phân loại nợ, yyyy-mm-dd. */
  period: string | null;
}

export interface DebtReport {
  /** Kỳ báo cáo yyyy-mm-dd (ngày cuối tháng). */
  period: string;
  fileName: string;
  rows: DebtReportRow[];
}

export type DebtTransitionKind = 'worse' | 'better' | 'new' | 'closed';

export interface DebtTransition {
  kind: DebtTransitionKind;
  customerCode: string;
  customerName: string;
  fromGroup: number | null;
  toGroup: number | null;
  fromDebt: number;
  toDebt: number;
  /** TLDP cụ thể phải trích ở kỳ sau (0 nếu khách hàng không còn trong kỳ sau). */
  toProvision: number;
  higherGroupLender: string;
}
