# Hướng dẫn AVM mới cho TTKD từ lúc lập phiếu đến khi nhận kết quả định giá

Trước khi tạo Phiếu yêu cầu (PYC), hãy xác định khách hàng cần biết giá trị sơ bộ của tài sản hay TTKD cần kết quả chính thức để trình hồ sơ tín dụng. Trên AVM, lựa chọn này quyết định loại hồ sơ và mức phí. Nếu chỉ cần giá sơ bộ, hãy chọn **Ước tính giá trị** ngay từ đầu. VietTin Valuation không phát hành bản dự thảo kết quả định giá.

## 1. Chọn loại hồ sơ và kiểm tra đơn vị định giá

AVM tự điền đơn vị định giá theo loại hồ sơ. Khi duyệt phiếu, Trưởng đơn vị chọn người phụ trách bước **Phân công** theo bảng sau.

| Loại hồ sơ | Đơn vị định giá | Nhân sự phân công |
| --- | --- | --- |
| Hồ sơ bình thường | VietTin Valuation | P.ĐGTS |
| Ước tính giá trị | VietTin Valuation | P.ĐGTS |
| Xem xét giá | VietTin Valuation | P.ĐGTS |
| Soát xét chứng thư | Vietbank | P.KSCL |

Nếu cần Thông báo kết quả định giá để trình cấp tín dụng, chọn **Hồ sơ bình thường**. Nếu chọn **Ước tính giá trị**, kiểm tra xem khách hàng có cần khảo sát hiện trạng hay không. Hai hình thức ước tính này có mức phí khác nhau.

## 2. Khai phí và thông tin xuất hóa đơn

Mở **Tạo PYC → Chi tiết phiếu yêu cầu → Phí định giá** và chọn **Có thu phí** hoặc **Không thu phí**.

| Tình huống | Cách khai trên AVM |
| --- | --- |
| Xem xét giá hoặc soát xét chứng thư | Chọn **Không thu phí**. |
| Định giá lại tài sản bảo đảm cho khoản vay có nợ từ nhóm 2 trở lên | Trong **Thông tin yêu cầu**, chọn **Định giá lại** và **Nợ nhóm 2 trở lên**. Chọn **Công ty CP Thẩm định giá Việt Tín**, sau đó chọn **Không thu phí**. |
| Chỉ cập nhật chủ sở hữu hoặc thông tin pháp lý để cấp lại kết quả, không khảo sát lại và giá trị tài sản giữ nguyên | Chọn **Không thu phí**. |
| Định giá để cấp tín dụng mới hoặc cấp thêm tín dụng | Chọn **Có thu phí** và áp dụng biểu phí hiện hành. |

Với hồ sơ có thu phí, nhập **Giá trị tài sản ước tính**, chọn **Nhóm tài sản** và **Ưu đãi/chương trình** nếu có. AVM sẽ tính phí sau ưu đãi. Kiểm tra số tiền trước khi nhập **Số tiền thanh toán** cho đợt này.

Ở mục **Thông tin xuất hóa đơn**, nhập tên cá nhân hoặc doanh nghiệp mua dịch vụ. Không ghi Vietbank là người mua. Dùng địa chỉ sau sáp nhập và đối chiếu với địa chỉ khách hàng trên PYC tư vấn giá. Hai địa chỉ phải khớp nhau.

## 3. Tạo mã QR và xác nhận tiền đặt cọc

Khách hàng có thể thanh toán thành hai đợt. **Trước khi VietTin Valuation khảo sát, khách hàng phải đặt cọc và TTKD phải có chứng từ thanh toán.**

1. Kiểm tra số tiền của đợt này rồi chọn **Tạo giao dịch & hiển thị QR**.
2. Tải mã QR và gửi cho khách hàng. Đề nghị khách hàng giữ nguyên nội dung chuyển khoản.
3. Sau khi khách hàng thanh toán, tải chứng từ lên AVM và chọn xác nhận thanh toán.

Nếu khách hàng chuyển khoản trực tiếp hoặc lập ủy nhiệm chi, thay `[MA PYC]` bằng mã phiếu đang xử lý và giữ nguyên phần còn lại của cú pháp.

| Đợt thanh toán | Nội dung chuyển khoản |
| --- | --- |
| Đặt cọc | `TT TIEN COC_[MA PYC]` |
| Thanh toán phần còn lại | `TT CON LAI_[MA PYC]` |

VietTin Valuation dùng mã phiếu để đối soát tự động. Nhập sai mã hoặc sai cú pháp có thể khiến đơn vị định giá chưa xác nhận được tiền và phải lùi lịch khảo sát.

## 4. Lấy chữ ký khách hàng và đính kèm đúng phiếu

Với hồ sơ do VietTin Valuation thực hiện, AVM tạo hai phiếu. Ngoài phiếu của TTKD, bạn cần lấy chữ ký trên **BM01 – Phiếu yêu cầu tư vấn giá dành cho khách hàng**.

1. Tải phiếu dành cho khách hàng ở định dạng PDF hoặc DOCX.
2. Kiểm tra mục **Người ủy quyền** trên BM01. AVM lấy thông tin này từ trường **Người hướng dẫn** trên màn hình tạo hoặc chỉnh sửa PYC.
3. Đề nghị khách hàng ký phiếu rồi tải bản đã ký lên **Hồ sơ pháp lý** của đúng tài sản.

## 5. Nhận kết quả và thu phần phí còn lại

Ngay khi AVM phát hành Thông báo kết quả định giá chính thức đã ký số, mở **Tìm kiếm → Chi tiết phiếu yêu cầu → 9. Chi tiết phí → Quản lý thanh toán**.

1. Cập nhật **Giá trị tài sản** theo kết quả chính thức và kiểm tra số phí còn phải thu.
2. Kiểm tra **Phí cộng thêm theo khoảng cách**. Khoản này chỉ hiển thị sau khi bộ phận Thẩm định chọn **Cập nhật tọa độ** và phát sinh khi quãng đường một chiều từ chi nhánh hoặc phòng giao dịch Vietbank đến tài sản từ 50 km trở lên.
3. Thông báo số tiền còn lại, hướng dẫn khách hàng chuyển vào tài khoản VietTin Valuation và tải chứng từ lên AVM.

## Khi AVM hiển thị sai phí hoặc hồ sơ dừng ở bước Phân công

**Đã chọn Hồ sơ bình thường nhưng lại áp dụng ưu đãi Ước tính giá trị.** Nếu chỉ cần giá sơ bộ, đổi loại hồ sơ thành **Ước tính giá trị**. Nếu cần kết quả chính thức và phiếu đã chuyển bước, vào **Tìm kiếm → Quản lý thanh toán**, xóa ưu đãi **Ước tính giá trị** rồi kiểm tra lại số phí AVM vừa tính.

**Phí vẫn khác dự kiến.** Đối chiếu giá trị tài sản ước tính, nhóm tài sản và chương trình ưu đãi với biểu phí đang áp dụng. Nếu cả ba đều đúng, liên hệ Phòng Chính sách và Vận hành – Trung tâm Định giá qua phong.csvh@vietbank.com.vn.

**Hồ sơ dừng ở bước Phân công sau khi nâng cấp.** Xóa bộ nhớ đệm hoặc thử mở AVM bằng trình duyệt khác. Nếu vẫn không chuyển bước được, liên hệ Phòng Chính sách và Vận hành để chuyển hồ sơ về bước Trưởng đơn vị. Trưởng đơn vị cần xóa bộ nhớ đệm trước khi duyệt lại.

Bài viết dựa trên *Tài liệu hướng dẫn AVM mới cho TTKD* và *Q&A v1.0* của Trung tâm Định giá. Khi xác định phạm vi áp dụng và mức thu, đối chiếu Mục 1 và Phụ lục 01 của Thông báo 3397/2026/TB-TGĐ ngày 17/11/2026 cùng các cập nhật biểu phí hiện hành.
