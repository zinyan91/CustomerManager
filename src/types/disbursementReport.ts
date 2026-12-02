/**
 * Báo cáo thu nợ – giải ngân theo tháng (biến động dư nợ từng tài khoản vay) do hệ thống ngân hàng xuất ra,
 * người dùng nạp lên Trung tâm báo cáo. Chỉ giữ các cột được tô vàng trong file gốc.
 * Dư nợ cuối kỳ = dư nợ đầu kỳ + giải ngân − thu nợ.
 */

export interface DisbursementRow {
  customerCode: string;
  customerName: string;
  /** DUDAU: dư nợ đầu kỳ. */
  openingBalance: number;
  /** CREDIT: giải ngân trong kỳ. */
  disbursed: number;
  /** DEBIT: thu nợ gốc trong kỳ. */
  collected: number;
  /** DUCUOI: dư nợ cuối kỳ. */
  closingBalance: number;
  /** Ngày mở (giải ngân), yyyy-mm-dd. */
  openDate: string | null;
  /** Ngày đáo hạn, yyyy-mm-dd. */
  dueDate: string | null;
  /** Hạn mức. */
  limit: number;
  /** TDCN_TDDN: loại vay. */
  loanType: string;
  /** MANV_QLTK: mã cán bộ quản lý. */
  officerCode: string;
}

export interface DisbursementReport {
  /** Kỳ báo cáo yyyy-mm-dd (ngày cuối tháng). */
  period: string;
  fileName: string;
  rows: DisbursementRow[];
}
