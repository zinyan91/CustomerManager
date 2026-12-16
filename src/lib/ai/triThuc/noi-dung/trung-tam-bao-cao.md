---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: Theo dõi đến hạn, danh mục đang vay, danh mục & tổng hợp, báo cáo nợ, thu nợ giải ngân, KQKD
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, báo cáo, reports, /reports, /tools/reports, /hub/reports, đến hạn, kỳ due, kunn đến hạn, hdtd đến hạn, danh mục đang vay, danh mục tổng hợp, kết quả kinh doanh, kqkd, dư nợ đơn vị, nợ nhóm, chuyển nhóm nợ, giải ngân, thu nợ]
trang: [/tools/reports]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/reports/alertData.ts, src/lib/reports/loanPortfolioTables.ts, src/lib/reports/registry.ts, src/lib/businessResult/sheet.ts, src/lib/debtReport/transitions.ts, src/lib/disbursementReport/summary.ts]
---
# Trung tâm báo cáo (/tools/reports và /hub/reports)

Số liệu thật và báo cáo vận hành tín dụng của đơn vị, khác trang **BCTC doanh nghiệp** (`/tools/corporate-financial`). Cần module `credit` hoặc `tools`.

## Sáu tab trong Trung tâm báo cáo
1. **Theo dõi đến hạn**: Gồm 4 nhóm cảnh báo thời gian thực:
   - **Kỳ due**: Kỳ trả gốc/lãi sắp đến hạn hoặc quá hạn.
   - **KUNN đến hạn**: KUNN đáo hạn ≤ 10 ngày hoặc quá hạn, gồm cả vay cầm cố.
   - **HĐTD đến hạn**: Hợp đồng tín dụng sắp hết hiệu lực.
   - **Định giá TSBĐ**: TSBĐ còn dư nợ sắp/đã hết hạn định giá (≤ 30 ngày).
   - Lọc Nhóm 1, kỳ đến hạn, tìm KH/CIF/số HĐ; xuất Excel, in.
2. **Danh mục đang vay**: Tổng hợp 4 bảng dữ liệu đang hiệu lực:
   - **Vay có TSBĐ** (`secured`): Mỗi KUNN còn dư nợ kèm KH, nhóm nợ, dư nợ, lãi suất, ngày giải ngân/đáo hạn, TSBĐ.
   - **Chi tiết KUNN – TSBĐ** (`matrix`): Tách từng dòng theo từng TSBĐ gắn với KUNN.
   - **Vay cầm cố** (`pledge`): Khoản vay cầm cố sổ tiết kiệm / chứng từ có giá.
   - **Huy động** (`deposit`): Sổ tiết kiệm, chứng chỉ tiền gửi, quy đổi VND, HĐ đang cầm cố.
   - Lọc nhóm nợ (Toàn bộ / Nhóm 1 / Nhóm 2–5), xuất Excel nhiều sheet.
3. **Danh mục & tổng hợp**: Chọn một hoặc nhiều mẫu báo cáo (Danh mục đang vay, Nợ due, KUNN, HĐTD, TSBĐ) và xuất chung vào một tệp Excel.
4. **Báo cáo nợ**: Nạp file nợ nhóm hằng tháng (tên file tùy ý), lưu CSDL (`DebtGroupReports`). Tab Danh sách nợ, Nợ nhóm 2–5 (hiện hữu/mới vào nhóm, theo CIC), Chuyển nhóm nợ (so 2 kỳ). AI đọc qua phanMuc `bao-cao-no`.
5. **Thu nợ giải ngân**: Nạp file biến động dư nợ từng khoản vay theo tháng và lưu vào `DisbursementReports`. Danh sách và Tổng hợp lọc theo cán bộ. Tên lấy từ tab Cán bộ quản lý trong mục Người dùng và Cán bộ quản lý. AI đọc qua phanMuc `thu-no-giai-ngan`.
6. **Kết quả kinh doanh (KQKD)**: Bảng chỉ tiêu kinh doanh lưu CSDL (`BusinessResultSheets`): Dư nợ, Huy động, Thẻ, BHNT/PNT, Số KH, CASA, TOI, LNTT, Lợi nhuận theo mốc ngày. Thu phí, Thu nhập lãi/dịch vụ đang ẩn.
   - Cột chênh lệch (`+/- tuần`, `+/- ...`) chọn theo chiều `Từ mốc → Đến mốc` và tính `Đến mốc − Từ mốc`.
   - Cột `GAP 2026` tính bằng `KH 2026 − Thực hiện` (dòng lũy kế cộng các mốc; dòng số dư lấy mốc cuối).
7. **Thu nhập và chi phí** (`?tab=thu-chi`). Gọi `docTrungTamBaoCao` với `phanMuc="thu-chi"` để đọc 12 tháng và lũy kế năm theo đơn vị. Đặt `tuKhoa` bằng ngày chốt YYYY-MM-DD nếu cần kỳ cũ. Để cập nhật, đính kèm Excel báo cáo nhanh thu nhập chi phí có ngày YYYYMMDD trong tên tệp, kiểm tra đơn vị và chọn **Lưu vào báo cáo**.
