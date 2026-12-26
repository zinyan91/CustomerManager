---
id: lai-lich-tra-no
tieuDe: Lãi và lịch trả nợ
moTa: Cách tính lãi, lịch trả gốc lãi, lãi phạt, tất toán trước hạn, vì sao số lệch
nhom: Tính toán và lãi
tuKhoa: [lãi, lãi suất, lịch trả nợ, lịch thu nợ, tổng gốc, lãi phạt, tất toán, thu nhanh, niên kim]
trang: [/tools/calculators, /loans]
nguon: [src/lib/loanMath.ts, src/lib/calcMath.ts, src/lib/loanSettlement.ts, src/hooks/usePaymentModal.ts, src/components/portfolio/PaymentModal.tsx]
---
# Lãi và lịch trả nợ

Quản lý khoản vay (KUNN) giữ lịch thật; Công cụ tính toán chỉ tính thử (9 công cụ).

## Lịch khoản vay thật
- Lãi kỳ = dư nợ đầu kỳ × lãi suất năm × ngày thực tế / 365 (từ giải ngân hoặc đến hạn kỳ trước tới đến hạn). Có ưu đãi/điều chỉnh lãi suất thì tách đoạn theo lãi suất rồi cộng.
- Gốc: mặc định "Gốc trả cuối kỳ". Kiểu khác: gốc khai tay hoặc tiền vay / (số kỳ − ân hạn gốc) làm tròn lên bội 10.000 đ. Kỳ ân hạn không trả gốc; kỳ cuối trả hết dư nợ nên tổng gốc = tiền vay.
- Trả trước một phần: giảm gốc hàng tháng chia lại gốc các kỳ sau theo dư nợ và số kỳ còn lại; rút ngắn kỳ hạn giữ gốc cũ.
- Ngày đến hạn: kỳ đầu là ngày trả đầu sau giải ngân; kỳ sau cùng ngày mỗi tháng (tháng ngắn lấy cuối tháng). Kỳ cuối theo ngày đáo hạn đã khai, thiếu thì giải ngân + kỳ hạn.
- Mở khoản vay thì tính lại lịch: kỳ chưa thu theo dư nợ thực tế; kỳ đã thu giữ lãi đã ghi.

## Quá hạn
- Gợi ý lãi phạt khi thu = gốc kỳ × lãi suất × 150% × ngày quá hạn / 365 (hệ số đặt riêng theo khoản vay); người dùng sửa số cuối.
- Mở form và cột lãi phạt chỉ tính phạt gốc. Đổi ngày thực trả hoặc số ngày quá hạn trong form thì cộng thêm lãi chậm trả 10%/năm trên lãi kỳ đó.

## Nút trên lịch trả nợ
- Thu nhanh: ghi mọi kỳ chưa thu đã đến hạn (gồm quá hạn), ngày thu = ngày đến hạn, lãi phạt = 0; số thu theo số đã khai hoặc gốc + lãi theo lịch.
- Tất toán trước hạn: phải thu = dư nợ gốc + lãi dồn tích (từ đầu kỳ hiện tại đến ngày tất toán, ngày/365) + phí trả trước hạn (% × dư nợ gốc, mặc định 0). Cắt các kỳ sau. Không áp dụng nếu đã tất toán, hết dư nợ hoặc ngày tất toán trước ngày bắt đầu tính lãi.
- Thu nhanh từng kỳ ở Tổng quan: chỉ kỳ chưa quá hạn, chưa khai trả trước/số thu; ngày thu là hôm nay.

## Chỗ dễ sai
- Niên kim trong công cụ tính lãi kỳ = dư nợ × lãi suất / 12; lịch thật dùng ngày/365 nên hai nơi lệch nhau.
- Làm tròn lên 10.000 đ làm gốc không đều; kỳ cuối nhận phần dư.
- Đổi ngày giải ngân/đáo hạn khi đã có lịch phải tính lại lịch mới dời kỳ chưa thu.
