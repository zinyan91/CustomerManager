---
id: tsbd-ltv
tieuDe: Tài sản bảo đảm, định giá và LTV
moTa: LTV theo loại tài sản, sức cấp tối đa, hiệu lực định giá, kiểm tra vượt tài sản bảo đảm
nhom: Hồ sơ tín dụng
tuKhoa: [tài sản bảo đảm, tsbd, tsđb, ltv, định giá, sức cấp, hiệu lực định giá, sổ tiết kiệm, tài sản hạn chế, vượt tài sản]
trang: [/collaterals]
nguon: [src/lib/collateralMath.ts, src/lib/creditLimit.ts, src/components/collateral/CollateralForm.tsx, src/components/collateral/CollateralTable.tsx, src/hooks/useCollateralController.ts, src/components/creditContract/CreditContractFormModal.tsx]
---
# Tài sản bảo đảm, định giá và LTV

## Công thức
- Sức cấp tối đa = giá trị định giá × LTV / 100 (giá trị định giá = 0 thì lấy giá trị ghi nhận).
- LTV dùng số nhập tay (kể cả 0); chưa nhập thì lấy mặc định theo loại.
- Mặc định theo loại (khớp tên đầy đủ/đầu tên, bỏ "BĐS -", không nhận ra thì 80%): Loại 1 80; Loại 2 70; Loại 3 60; Loại 4 55; Hạn chế nhận TS 0; Sổ tiết kiệm 100; STK khác 90; Giấy tờ 80; Phương tiện 70; Máy móc 60; Hàng hóa 50; Quyền tài sản 50.

## Form tài sản
Chọn "Phân loại Tài sản bảo đảm" sẽ đặt lại "Tỷ lệ LTV" theo mặc định (mất số sửa tay). 6 lựa chọn form: Bất động sản đất ở 80; Bất động sản khác 80; Phương tiện vận tải 70; Tiền gửi / Sổ tiết kiệm 80; Máy móc thiết bị 60; Tài sản khác 80.
Loại hạn chế nhận có LTV 0%; nhập LTV > 0 sẽ hỏi "Trình ngoại lệ — Cần phê duyệt" và đánh dấu ngoại lệ.

## Hiệu lực định giá
- Hết hạn = ngày định giá + số tháng hiệu lực (mặc định 12).
- Trạng thái: Chưa định giá (thiếu ngày); Hết hiệu lực (quá hạn); Sắp hết hạn (≤ 60 ngày); Đang hiệu lực.
- Hết hiệu lực hoặc chưa định giá thì sức cấp khả dụng = 0; sắp hết hạn vẫn dùng được.

## Kiểm tra vượt TSBĐ
Hợp đồng và thẻ dùng chung tài sản gộp thành cụm. Nghĩa vụ cụm = hạn mức HĐ xoay vòng (hạn mức chung tính một lần) + dư nợ vay từng lần + hạn mức thẻ đã cấp. Vượt tổng sức cấp khả dụng thì báo mức vượt và liệt kê TS hết hiệu lực/chưa định giá.

## Thẻ tín dụng thế chấp sổ tiết kiệm
Trần thẻ = 90% giá trị sổ (= 0 nếu định giá hết hiệu lực/chưa có), chỉ áp cho loại bắt đầu bằng "Sổ tiết kiệm" hoặc "STK".

## Chỗ dễ sai
- Cột "Sức cấp tối đa" ở bảng TS không xét hiệu lực định giá; màn HĐTD và kiểm tra vượt có xét. TS hết hiệu lực vẫn hiện sức cấp ở bảng nhưng = 0 khi cấp hạn mức.
- "Tiền gửi / Sổ tiết kiệm" trên form có LTV 80% và không tính trần thẻ như sổ tiết kiệm. Mức 100%/90% chỉ áp cho "Sổ tiết kiệm" hoặc "STK khác".
