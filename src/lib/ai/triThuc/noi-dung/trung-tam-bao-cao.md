---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: KQKD, báo cáo huy động, thu chi, báo cáo nợ, danh mục đang vay, thu nợ giải ngân, khoản vay và lãi suất, theo dõi đến hạn
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, báo cáo, reports, /reports, /tools/reports, /hub/reports, đến hạn, kỳ due, kunn, hdtd, danh mục đang vay, HMTD, từng lần, kqkd, dư nợ, nợ nhóm, chuyển nhóm, giải ngân, thu nợ, huy động]
trang: [/tools/reports]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/reports/alertData.ts, src/lib/reports/loanPortfolioTables.ts, src/lib/reports/registry.ts, src/lib/businessResult/sheet.ts, src/lib/debtReport/transitions.ts, src/lib/disbursementReport/summary.ts]
---

# Trung tâm báo cáo

Chỉ Admin và SRBO xem tại reports.felixhome.tech. BCTC doanh nghiệp ở `/tools/corporate-financial`.

## Tám tab báo cáo

1. **Báo cáo nhanh kinh doanh** (KQKD): dư nợ, huy động, thẻ, BHNT/PNT, số KH, CASA, TOI, LNTT, lợi nhuận ngày. Ẩn thu phí, thu nhập lãi/dịch vụ. Chênh lệch = Đến mốc − Từ mốc; GAP 2026 = KH 2026 − Thực hiện. Cộng lũy kế, lấy số dư cuối.
2. **Báo cáo huy động** (`huy-dong`): lọc sổ theo đáo hạn, cán bộ, tên, CIF hoặc số tài khoản; xuất Excel.
3. **Thu nhập và chi phí** (`thu-chi`): đọc 12 tháng, lũy kế năm; tra kỳ cũ bằng `tuKhoa` YYYY-MM-DD; lưu dòng, cột ẩn theo tài khoản.
4. **Báo cáo nợ** (`bao-cao-no`): nạp tệp tháng; xem nợ nhóm 2–5 hiện hữu, mới vào nhóm, theo CIC và chuyển nhóm giữa hai kỳ.
5. **Danh mục đang vay**: lọc toàn bộ, nhóm 1 hoặc 2–5, xuất Excel nhiều sheet.
   - Gộp STT, CIF, tên KH; mỗi GNN hiện HĐTD riêng. Tái tục tạo HĐTD mới, gia hạn giữ HĐTD gốc. Tách từng TSBĐ.
   - HMTD = Hạn mức tín dụng, Từng lần = Cho vay từng lần. Excel giữ tên, số GNN đủ, thời hạn GNN/HĐTD, hiệu lực định giá, ngày còn lại. Tô vàng/đỏ khi cảnh báo.
   - Đủ quyền và khớp TK, CIF, KUNN: lấy dư nợ quy đổi, lãi suất, đáo hạn từ Excel mới nhất; CRM bổ sung HĐTD, TSBĐ, dữ liệu thiếu. TK chưa ghép chỉ hiện ở Toàn bộ khi CIF duy nhất và khớp hết KUNN đang vay. Không suy HĐTD từ CIF.
   - Ghép TSBĐ theo HĐTD/KUNN (tính một lần). Cầm cố gồm sổ, CCTG; huy động gồm sổ, CCTG, quy đổi VND, HĐ cầm cố.
6. **Thu nợ giải ngân** (`thu-no-giai-ngan`): nạp biến động dư nợ từng khoản theo tháng, lọc theo cán bộ quản lý.
7. **Theo dõi khoản vay và lãi suất** (`loan-tracking`): Felix nạp CSV/Excel vào KQKD và khoản vay theo quyền, trả kết quả từng phần, 4 nhóm ngày.
8. **Theo dõi đến hạn**: cảnh báo gốc/lãi, KUNN gồm cầm cố (≤ 10 ngày), HĐTD, định giá TSBĐ còn dư nợ (≤ 30 ngày) và quá hạn. Lọc nhóm 1, kỳ, KH/CIF/HĐ; xuất Excel/in.

## Felix
Hỏi tăng giảm, GAP theo ngày/tháng. Tải Excel, PDF, PNG hoặc in trong chat; ảnh nhiều trang đóng ZIP.
