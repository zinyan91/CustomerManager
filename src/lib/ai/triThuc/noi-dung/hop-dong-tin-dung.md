---
id: hop-dong-tin-dung
tieuDe: Hợp đồng tín dụng (HĐTD)
moTa: Hạn mức, khả dụng giải ngân, hiệu lực, số KUNN, đóng và xóa HĐTD, quy tắc sản phẩm
nhom: Hồ sơ tín dụng
tuKhoa: [hợp đồng tín dụng, hdtd, hạn mức, khả dụng giải ngân, kunn, số kunn, đóng hdtd, xoay vòng, cho vay từng lần]
trang: [/credit-contracts]
nguon: [src/lib/creditContract.ts, src/lib/loanProductRules.ts, src/lib/kunnForm.ts, src/hooks/useCreditContractController.ts, src/components/creditContract/CreditContractFormModal.tsx, src/components/creditContract/KunnAccordionItem.tsx]
---
# Hợp đồng tín dụng

Gửi cùng lúc CCCD, HĐTD và định giá. Felix đối chiếu CIF, CCCD, số HĐTD rồi tra HĐ thế chấp và TSBĐ. Trùng tên thì chọn CIF trên thẻ. Lưu khách hàng và định giá trước nếu hợp đồng mới cần chúng.

Kiểm tra tiền, kỳ hạn, hiệu lực và TSBĐ rồi bấm “Lưu HĐTD” trong chat. Chọn “Mở biểu mẫu khoản vay” để sửa liên kết tài sản. Hạn giải ngân Điều 5 không tự điền ngày hết hiệu lực. Felix không tự tạo KUNN hay sửa HĐ thế chấp.

## Tạo và sửa
Chọn “Khách hàng tác nghiệp” để xem hạn mức, dư nợ, khả dụng và KUNN. Bấm “TẠO HỢP ĐỒNG” để thêm.
- Nhập số HĐTD, phương thức, hạn mức, thời hạn tối đa (tháng), ngày hiệu lực, hết hạn và mục đích. Chọn TSBĐ hoặc “Không có TSBĐ”.
- Khả năng bảo đảm chỉ tính tài sản đã chọn còn hiệu lực định giá, mặc định 0. Tỷ lệ bảo đảm bằng khả năng này chia tổng hạn mức HĐTD của khách. Chỉ cảnh báo thiếu TSBĐ khi 0 < khả năng < hạn mức nhập, vẫn cho lưu.

## Khả dụng giải ngân
- Hạn mức tín dụng và thẻ xoay vòng trừ dư nợ KUNN chưa tất toán. Tất toán xong dùng lại được.
- Cho vay từng lần và cầm cố sổ tiết kiệm trừ toàn bộ đã giải ngân, kể cả khoản đã tất toán.
- Đóng, hết hoặc chưa hiệu lực, hết hạn mức thì khả dụng bằng 0 và khóa giải ngân. Còn ≤ 30 ngày là sắp hết hạn.

## Đóng và xóa
“Tất toán HĐTD” khi mọi KUNN đã tất toán. “Mở lại HĐTD” để giải ngân tiếp. Chỉ xóa khi không còn KUNN kể cả đã tất toán và không thuộc HĐTC.

## Giải ngân từ HĐTD
Số gợi ý dạng số HĐTD/GNN-01, lấy số lượng KUNN cộng 1 nên có thể trùng sau khi xóa. Trùng số dù khác hoa thường đều không lưu được. HĐTD đã đóng không chọn được trong KUNN. Giải ngân ngoài thời gian hiệu lực chỉ cảnh báo. Nếu KUNN đáo hạn sau hiệu lực HĐTD thì tất toán xong không giải ngân lại được.

## Sản phẩm
- Hạn mức tín dụng dùng cho kinh doanh, thường 12 hoặc 24 tháng, KUNN 3–12 tháng.
- Vay từng lần 60–360 tháng, ân hạn gốc 6, 12, 15, 18, 24 hoặc 36 tháng để tiêu dùng, xây sửa nhà, mua bất động sản hoặc nhà hình thành trong tương lai.
- Kỳ hạn KUNN ngoài khoảng chỉ cảnh báo cần phê duyệt ngoại lệ.
