---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: Theo dõi đến hạn, danh mục đang vay, khoản vay và lãi suất, thu chi, báo cáo nợ, thu nợ giải ngân, KQKD
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, báo cáo, reports, /reports, /tools/reports, /hub/reports, đến hạn, kỳ due, kunn đến hạn, hdtd đến hạn, danh mục đang vay, danh mục tổng hợp, kết quả kinh doanh, kqkd, dư nợ đơn vị, nợ nhóm, chuyển nhóm nợ, giải ngân, thu nợ]
trang: [/tools/reports]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/reports/alertData.ts, src/lib/reports/loanPortfolioTables.ts, src/lib/reports/registry.ts, src/lib/businessResult/sheet.ts, src/lib/debtReport/transitions.ts, src/lib/disbursementReport/summary.ts]
---

# Trung tâm báo cáo

Chỉ Admin và SRBO xem số liệu đơn vị tại reports.felixhome.tech. BCTC doanh nghiệp ở `/tools/corporate-financial`.

## Bảy tab báo cáo

1. **Báo cáo nhanh kinh doanh** (KQKD, `BusinessResultSheets`) theo dõi dư nợ, huy động, thẻ, BHNT/PNT, số KH, CASA, TOI, LNTT và lợi nhuận theo ngày. Thu phí và thu nhập lãi/dịch vụ đang ẩn.
   - Chênh lệch = Đến mốc − Từ mốc.
   - GAP 2026 = KH 2026 − Thực hiện. Dòng lũy kế cộng các mốc, dòng số dư lấy mốc cuối.
2. **Thu nhập và chi phí** (`?tab=thu-chi`). Gọi `docTrungTamBaoCao` với `phanMuc="thu-chi"` để đọc 12 tháng và lũy kế năm theo đơn vị. Để xem kỳ cũ, đặt `tuKhoa` bằng ngày chốt YYYY-MM-DD. Đính kèm Excel có ngày YYYYMMDD trong tên tệp, kiểm tra đơn vị rồi chọn **Lưu vào báo cáo**.
3. **Báo cáo nợ** (`DebtGroupReports`, `phanMuc="bao-cao-no"`). Nạp tệp nợ nhóm tháng, tên tùy ý. Xem danh sách nợ, nhóm 2–5 (hiện hữu, mới vào nhóm, theo CIC) và chuyển nhóm giữa hai kỳ.
4. **Danh mục đang vay** lọc toàn bộ, nhóm 1 hoặc nhóm 2–5 và xuất Excel nhiều sheet.
   - **Vay có TSBĐ** (`secured`) liệt kê KUNN còn dư nợ, KH, nhóm nợ, dư nợ, lãi suất, ngày giải ngân, đáo hạn và TSBĐ.
   - **Chi tiết KUNN – TSBĐ** (`matrix`) tách từng TSBĐ theo KUNN.
   - **Vay cầm cố** (`pledge`) gồm vay cầm cố sổ tiết kiệm hoặc chứng từ có giá.
   - **Huy động** (`deposit`) gồm sổ tiết kiệm, chứng chỉ tiền gửi, quy đổi VND và hợp đồng đang cầm cố.
5. **Thu nợ giải ngân** (`DisbursementReports`, `phanMuc="thu-no-giai-ngan"`). Nạp biến động dư nợ từng khoản vay theo tháng. Lọc Danh sách và Tổng hợp theo tên ở tab Cán bộ quản lý.
6. **Theo dõi khoản vay và lãi suất** (`?tab=loan-tracking`) hiển thị lần nạp mới nhất và hỗ trợ xuất Excel. Khi một bảng CSV hoặc Excel có đủ cột khoản vay và dư nợ quy đổi, Felix cập nhật cả KQKD và chi tiết khoản vay theo quyền. Xem kết quả lưu từng báo cáo và bốn nhóm ngày trong câu trả lời. Ngày chốt dư nợ lấy từ bảng hoặc tên tệp.
7. **Theo dõi đến hạn** cảnh báo kỳ gốc/lãi sắp đến hoặc quá hạn, KUNN còn ≤ 10 ngày hoặc quá hạn (kể cả cầm cố), HĐTD sắp hết hiệu lực và định giá TSBĐ còn dư nợ sắp hết hạn (≤ 30 ngày) hoặc đã hết hạn. Lọc nhóm 1, kỳ đến hạn, tìm KH/CIF/số HĐ, xuất Excel hoặc in.

## Felix
Từ mọi màn hình có Felix, hỏi tăng giảm và GAP theo ngày hoặc tháng. Tải Excel, PDF, PNG hoặc in ngay trong chat. Ảnh nhiều trang nằm trong ZIP.
