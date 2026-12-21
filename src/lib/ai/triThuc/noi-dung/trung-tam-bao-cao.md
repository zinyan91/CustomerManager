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

## Tám tab báo cáo

1. **Báo cáo nhanh kinh doanh** (KQKD) theo dõi dư nợ, huy động, thẻ, BHNT/PNT, số KH, CASA, TOI, LNTT và lợi nhuận ngày. Ẩn thu phí và thu nhập lãi/dịch vụ. Chênh lệch = Đến mốc − Từ mốc. GAP 2026 = KH 2026 − Thực hiện. Cộng lũy kế, lấy số dư cuối.
2. **Thu nhập và chi phí**. Gọi `docTrungTamBaoCao` với `phanMuc="thu-chi"` để đọc 12 tháng và lũy kế năm. Tra kỳ cũ bằng `tuKhoa` YYYY-MM-DD. Lưu dòng, cột ẩn theo tài khoản.
3. **Báo cáo nợ** (`bao-cao-no`). Nạp tệp tháng tên tùy ý. Xem nợ nhóm 2–5 hiện hữu, mới vào nhóm, theo CIC và chuyển nhóm giữa hai kỳ.
4. **Danh mục đang vay** lọc toàn bộ, nhóm 1 hoặc 2–5, xuất Excel nhiều sheet.
   - Vay có TSBĐ gom KUNN theo KH và HĐTD. Tái tục tạo HĐTD mới. Gia hạn sau tái đánh giá giữ HĐTD gốc. Mỗi tài sản hiện một lần. Không suy liên kết từ vị trí dòng.
   - Khi được phép và khớp tài khoản, CIF, KUNN, lấy dư nợ quy đổi, lãi suất, đáo hạn từ Excel mới nhất. CRM cung cấp hợp đồng, tài sản và dữ liệu thiếu. Tài khoản chưa liên kết chỉ hiện ở Toàn bộ nếu CIF duy nhất và mọi KUNN đang vay đã đối chiếu. Không suy HĐTD từ CIF.
   - Chi tiết KUNN – TSBĐ chỉ ghép theo liên kết HĐTD hoặc KUNN, tính mỗi tài sản một lần. Vay cầm cố gồm sổ và chứng từ có giá. Huy động gồm sổ, CCTG, quy đổi VND và HĐ cầm cố.
5. **Thu nợ giải ngân** (`thu-no-giai-ngan`). Nạp biến động dư nợ từng khoản theo tháng. Lọc theo cán bộ quản lý.
6. **Theo dõi khoản vay và lãi suất** (`loan-tracking`). Felix nạp CSV/Excel đủ cột vào KQKD và khoản vay theo quyền, trả kết quả từng phần và bốn nhóm ngày.
7. **Theo dõi đến hạn** cảnh báo gốc/lãi, KUNN kể cả cầm cố (≤ 10 ngày), HĐTD, định giá TSBĐ còn dư nợ (≤ 30 ngày) và quá hạn. Lọc nhóm 1, kỳ, KH/CIF/số HĐ. Xuất Excel hoặc in.
8. **Báo cáo huy động** (`huy-dong`) lọc sổ theo đáo hạn, cán bộ, tên, CIF hoặc số tài khoản. Xuất Excel.

## Felix
Hỏi tăng giảm và GAP theo ngày hoặc tháng. Tải Excel, PDF, PNG hoặc in trong chat. Ảnh nhiều trang nằm trong ZIP.
