---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: Theo dõi đến hạn, danh mục đang vay, danh mục & tổng hợp và bảng kết quả kinh doanh (KQKD) đơn vị
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, báo cáo, reports, /reports, /tools/reports, /hub/reports, đến hạn, kỳ due, kunn đến hạn, hdtd đến hạn, danh mục đang vay, danh mục tổng hợp, kết quả kinh doanh, kqkd, dư nợ đơn vị, nợ nhóm, chuyển nhóm nợ]
trang: [/tools/reports]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/reports/alertData.ts, src/lib/reports/loanPortfolioTables.ts, src/lib/reports/registry.ts, src/lib/businessResult/sheet.ts, src/lib/debtReport/transitions.ts, supabase/migrations/87_bao_cao_no_nhom.sql]
---
# Trung tâm báo cáo (/tools/reports và /hub/reports)

Trang tổng hợp số liệu thật và báo cáo vận hành tín dụng của đơn vị, tách biệt hoàn toàn với trang **Báo cáo tài chính doanh nghiệp** (`/tools/corporate-financial`). Tài khoản có quyền module Tín dụng (`credit`) hoặc Công cụ (`tools`) mới mở được.

## Năm tab trong Trung tâm báo cáo
1. **Theo dõi đến hạn**: Gồm 4 nhóm cảnh báo thời gian thực:
   - **Kỳ due**: Kỳ trả gốc/lãi sắp đến hạn hoặc quá hạn.
   - **KUNN đến hạn**: Giấy nhận nợ có ngày đáo hạn trong ngưỡng theo dõi (≤ 10 ngày hoặc quá hạn), gồm cả vay cầm cố tiết kiệm.
   - **HĐTD đến hạn**: Hợp đồng tín dụng sắp hết hiệu lực.
   - **Định giá TSBĐ**: Tài sản bảo đảm của các khoản còn dư nợ sắp hết hiệu lực định giá (≤ 30 ngày hoặc đã hết hạn).
   - Có bộ lọc Nhóm 1, kỳ đến hạn, ô tìm tên KH/CIF/số HĐ và nút xuất Excel hoặc in.
2. **Danh mục đang vay**: Tổng hợp 4 bảng dữ liệu đang hiệu lực:
   - **Vay có TSBĐ** (`secured`): Mỗi KUNN đang còn dư nợ kèm KH, nhóm nợ, mức cấp, số nhận nợ, dư nợ, lãi suất, ngày giải ngân/đáo hạn và TSBĐ.
   - **Chi tiết KUNN – TSBĐ** (`matrix`): Tách từng dòng theo từng TSBĐ gắn với KUNN.
   - **Vay cầm cố** (`pledge`): Khoản vay cầm cố sổ tiết kiệm / chứng từ có giá.
   - **Huy động** (`deposit`): Sổ tiết kiệm, chứng chỉ tiền gửi, số tiền quy đổi VND và hợp đồng đang cầm cố.
   - Lọc theo nhóm nợ (Toàn bộ / Nhóm 1 / Nhóm 2–5) và xuất workbook Excel nhiều sheet.
3. **Danh mục & tổng hợp**: Chọn một hoặc nhiều mẫu báo cáo (Danh mục đang vay, Nợ due, KUNN, HĐTD, TSBĐ) và xuất chung vào một tệp Excel.
4. **Báo cáo nợ**: Nạp file nợ nhóm hằng tháng (đọc theo tiêu đề cột, tên file tùy ý), lưu CSDL (`DebtGroupReports`). Tab Danh sách nợ và Chuyển nhóm nợ (so 2 kỳ theo nhóm CIC). AI đọc qua phanMuc `bao-cao-no`.
5. **Kết quả kinh doanh (KQKD)**: Bảng chỉ tiêu kinh doanh đơn vị lưu trên CSDL (`BusinessResultSheets`): Dư nợ, Huy động, Thẻ, BHNT/PNT, Số KH, CASA, TOI, LNTT, Lợi nhuận theo mốc ngày. Thu phí, Thu nhập lãi/dịch vụ đang ẩn.
   - Cột chênh lệch (`+/- tuần`, `+/- ...`) chọn theo chiều `Từ mốc → Đến mốc` và tính `Đến mốc − Từ mốc`.
   - Cột `GAP 2026` tính bằng `KH 2026 − Thực hiện` (dòng lũy kế cộng các mốc; dòng số dư lấy mốc cuối).
