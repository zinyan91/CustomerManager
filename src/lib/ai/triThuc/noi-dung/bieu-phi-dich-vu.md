---
id: bieu-phi-dich-vu
tieuDe: Biểu phí dịch vụ KHCN (2932/2026/QĐ-BĐH)
moTa: Tra cứu biểu phí dịch vụ và cấp tín dụng KHCN theo 9 phụ lục, tính thử phí SMS Banking và sao chép nhanh mã phí
nhom: Tra cứu
tuKhoa: [biểu phí, dịch vụ, 2932, sms banking, charge code, số đẹp, bảo lãnh]
trang: [/reference/service-fees]
nguon: [src/components/views/ServiceFeeLookupView.tsx, src/lib/serviceFees/search.ts]
---
# Biểu phí dịch vụ KHCN

Hiển thị toàn bộ biểu phí theo Quyết định `2932/2026/QĐ-BĐH` (hiệu lực `01/09/2026`), gồm 9 phụ lục từ mở số đẹp, TK & ngân quỹ, TTQT, NH điện tử, tín dụng, bảo lãnh, thẻ, dịch vụ khác tới bảng mã phí (Charge code).

## Điểm mới
- Phí SMS Banking (PL04): ≤ 20 SMS thu 15.000đ/tháng; > 20 SMS cộng 800đ/tin vượt, trần tối đa 200.000đ/tháng (chưa VAT).
- Có ô tính thử phí SMS và nút sao chép nhanh Charge code / Pseudonym tại PL09.
