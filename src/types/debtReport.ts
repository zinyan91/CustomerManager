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

/** cic: nhóm không đổi giữa hai kỳ nhưng kỳ sau nhóm CIC cao hơn nhóm tự phân loại. */
export type DebtTransitionKind = 'worse' | 'better' | 'cic' | 'new' | 'closed';

export interface DebtTransition {
  kind: DebtTransitionKind;
  customerCode: string;
  customerName: string;
  fromGroup: number | null;
  /** Nhóm tự phân loại kỳ sau. */
  toSelfGroup: number | null;
  /** Nhóm tham chiếu CIC kỳ sau. */
  toGroup: number | null;
  fromDebt: number;
  toDebt: number;
  /** TLDP cụ thể phải trích ở kỳ sau (0 nếu khách hàng không còn trong kỳ sau). */
  toProvision: number;
  higherGroupLender: string;
}

/** Hiện hữu: kỳ so sánh đã nợ nhóm 2–5; mới vào nhóm: kỳ so sánh còn nhóm 1 hoặc chưa có. */
export type GroupedDebtStatus = 'existing' | 'new';

/** Một khách hàng đang nợ nhóm 2–5 trong kỳ (đã gộp các dòng cùng mã). */
export interface GroupedDebtCustomer {
  customerCode: string;
  customerName: string;
  selfGroup: number | null;
  /** Nhóm tham chiếu CIC (2–5). */
  group: number;
  /** Nhóm kỳ so sánh: null nếu kỳ đó chưa có KH; undefined nếu không chọn kỳ so sánh. */
  prevGroup?: number | null;
  status: GroupedDebtStatus | null;
  /** Nhóm CIC cao hơn nhóm tự phân loại: bị kéo nhóm do nợ ở TCTD khác. */
  byCic: boolean;
  totalDebt: number;
  provision: number;
  provisionDelta: number;
  higherGroupLender: string;
}
