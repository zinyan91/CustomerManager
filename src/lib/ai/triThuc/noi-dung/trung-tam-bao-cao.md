---
id: trung-tam-bao-cao
tieuDe: Trung tâm báo cáo (/reports)
moTa: Theo dõi đến hạn, danh mục đang vay, khoản vay và lãi suất, thu chi, báo cáo nợ, thu nợ giải ngân, KQKD
nhom: Báo cáo và Theo dõi
tuKhoa: [trung tâm báo cáo, báo cáo, reports, /reports, /tools/reports, /hub/reports, đến hạn, kỳ due, kunn đến hạn, hdtd đến hạn, danh mục đang vay, HMTD, từng lần, danh mục tổng hợp, kết quả kinh doanh, kqkd, dư nợ đơn vị, nợ nhóm, chuyển nhóm nợ, giải ngân, thu nợ]
trang: [/tools/reports]
nguon: [src/components/views/ReportCenterView.tsx, src/lib/reports/alertData.ts, src/lib/reports/loanPortfolioTables.ts, src/lib/reports/registry.ts, src/lib/businessResult/sheet.ts, src/lib/debtReport/transitions.ts, src/lib/disbursementReport/summary.ts]
---

# Trung tâm báo cáo

Chỉ Admin và SRBO xem số liệu đơn vị tại reports.felixhome.tech. BCTC doanh nghiệp ở `/tools/corporate-financial`.

## Tám tab báo cáo

1. **Báo cáo nhanh kinh doanh** (KQKD) theo dõi dư nợ, huy động, thẻ, BHNT/PNT, số KH, CASA, TOI, LNTT và lợi nhuận ngày. Ẩn thu phí và thu nhập lãi/dịch vụ. Chênh lệch = Đến mốc − Từ mốc. GAP 2026 = KH 2026 − Thực hiện. Cộng lũy kế, lấy số dư cuối.
2. **Thu nhập và chi phí**. `phanMuc="thu-chi"` đọc 12 tháng, lũy kế năm. Tra kỳ cũ bằng `tuKhoa` YYYY-MM-DD. Lưu dòng, cột ẩn theo tài khoản.
3. **Báo cáo nợ** (`bao-cao-no`). Nạp tệp tháng. Xem nợ nhóm 2–5 hiện hữu, mới vào nhóm, theo CIC và chuyển nhóm giữa hai kỳ.
4. **Danh mục đang vay** lọc toàn bộ, nhóm 1 hoặc 2–5, xuất Excel nhiều sheet.
   - Gộp STT, CIF, tên KH. Mỗi GNN hiện HĐTD riêng. Tái tục tạo HĐTD mới, gia hạn giữ HĐTD gốc. Tách từng TSBĐ, không ghép theo dòng.
   - HMTD = Hạn mức tín dụng, Từng lần = Cho vay từng lần. Excel giữ tên và số GNN đầy đủ, thời hạn GNN, HĐTD, hiệu lực định giá và số ngày còn lại. Màn hình chỉ tô vàng, đỏ khi cần cảnh báo.
   - Đủ quyền và khớp tài khoản, CIF, KUNN thì lấy dư nợ quy đổi, lãi suất, đáo hạn từ Excel mới nhất. CRM bổ sung HĐTD, TSBĐ, dữ liệu thiếu. Tài khoản chưa ghép chỉ hiện ở Toàn bộ nếu CIF duy nhất và đã khớp mọi KUNN đang vay. Không suy HĐTD từ CIF.
   - Ghép TSBĐ theo HĐTD hoặc KUNN, tính một lần. Vay cầm cố gồm sổ và chứng từ có giá. Huy động gồm sổ, CCTG, quy đổi VND và HĐ cầm cố.
5. **Thu nợ giải ngân** (`thu-no-giai-ngan`). Nạp biến động dư nợ từng khoản theo tháng. Lọc theo cán bộ quản lý.
6. **Theo dõi khoản vay và lãi suất** (`loan-tracking`). Felix nạp CSV/Excel đủ cột vào KQKD và khoản vay theo quyền, trả kết quả từng phần và bốn nhóm ngày.
7. **Theo dõi đến hạn** cảnh báo gốc/lãi, KUNN kể cả cầm cố (≤ 10 ngày), HĐTD, định giá TSBĐ còn dư nợ (≤ 30 ngày) và quá hạn. Lọc nhóm 1, kỳ, KH/CIF/số HĐ. Xuất Excel hoặc in.
8. **Báo cáo huy động** (`huy-dong`) lọc sổ theo đáo hạn, cán bộ, tên, CIF hoặc số tài khoản. Xuất Excel.

## Felix
Hỏi tăng giảm và GAP theo ngày hoặc tháng. Tải Excel, PDF, PNG hoặc in trong chat. Ảnh nhiều trang nằm trong ZIP.
