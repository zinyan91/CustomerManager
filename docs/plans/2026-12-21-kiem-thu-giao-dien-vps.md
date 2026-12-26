# Kiểm thử giao diện trên VPS ngày 21/12/2026

## Kiểm thử lại sau khi sửa

Đã tạo nhánh dự phòng `backup-20261221-2012` trong cả ba repo. Các thay đổi chỉ nằm trong mã nguồn local và môi trường thử đã dọn. Không áp dụng migration vào hệ thống hiện hành.

| Ca thử qua Chrome | Kết quả sau khi sửa |
|---|---|
| CRM, ba cửa sổ sửa hai hồ sơ | Hai lần lưu thành công. Phiên giữ bản cũ nhận cảnh báo. SQL ghi nhận hai hồ sơ từ v1 lên v2, hồ sơ ngoài quyền vẫn ở v1. |
| FelixWeb, hai phiên User cùng sửa tên | Thử từ tên trống và từ tên đã có. Mỗi lượt chỉ một phiên báo đã lưu. Phiên còn lại giữ bản nháp và yêu cầu tải lại. Cả hai tải lại đều thấy tên bên thắng, khớp SQL. |
| Felix Admin, đăng nhập và đọc dữ liệu | User và Supporter nhận 403 khi đăng nhập, sau đó đọc API catalog nhận 401. Hai Admin vào dashboard và lưu được. User vẫn đăng nhập được FelixWeb. |
| Felix Admin, hai Admin tạo và sửa Office ISO | Mỗi lượt một 200 và một 412. Phiên bị chặn có nút tải lại sau phản hồi 340 ms khi tạo và 202 ms khi sửa. SQL giữ một danh mục ở v2. |
| Felix Admin, hai Admin tạo Windows ISO | Một 200 và một 412 sau 170 ms. Chỉ một bản được tạo. |

**Đối chứng Windows ISO.** Hai Admin sửa cùng phiên bản, mỗi bản JSON 58 byte. Dùng cùng ứng dụng, đổi riêng mã lỗi SQL của RPC. Với `40001`, lần ghi bị từ chối mất 25.002 ms ở RPC và 25.177 ms tới khi trình duyệt nhận phản hồi. Với `PT412`, các số tương ứng là 73 và 340 ms. Giao diện báo đúng xung đột phiên bản. Sau một lần tạo và hai lượt sửa, bảng catalog ghi v3 và bảng chi tiết chỉ có một danh mục. Đây là số đo từng lượt với dữ liệu nhỏ.

**Phạm vi.** Chạy trên VPS thật trong mạng Docker nội bộ, giới hạn tài nguyên, chỉ có dữ liệu giả. Hai bản Next.js build local không tải Google Fonts. Schema Felix lấy từ cụm VPS bằng pg_dump chỉ đọc, dùng quyền thử riêng. Cụm CRM trên VPS có 0 bảng public lúc kiểm tra. Do đó bản thử CRM dùng biểu mẫu CustomerDrawerForm, hook và API lưu thật với bảng tối giản, RLS thử và ngữ cảnh người dùng mô phỏng. Chưa kiểm lại đăng nhập CRM, RLS đầy đủ, tích hợp ngoài hoặc thiết bị di động thật.

**Kiểm tra mã.** Vitest chạy 32 bài CRM, 13 bài FelixWeb, 33 bài Felix Admin, gồm kiểm tra phiên User cũ và đăng nhập web, di động. TypeScript và lint đều đạt trên ba repo. Đã đóng đường hầm, dọn tệp, mạng và container thử. Trước và sau đều có 20 container, hai cụm báo OK. Sau khi dọn, /login trả 200 và hai bộ hẹn giờ sao lưu, tải lên hoạt động.

**Khi phát hành.** Thử migration `92_customer_profile_version.sql` trên bản sao CRM đầy đủ trước khi đưa mã giao diện mới vào dùng. Các phiên CRM cũ cần tải lại để nhận phiên bản hồ sơ. Felix Admin cần mã nhận cả hai loại lỗi và migration `20261221131300_catalog_conflict.sql` trong repo FelixWeb. Quy tắc chỉ Admin đăng nhập áp dụng cho cả web và ứng dụng quản trị di động. Kiểm tra catalog lớn và đồng bộ R2 trước khi mở công khai.

## Kết quả ban đầu trước khi sửa

Playwright chạy Chrome qua đường hầm SSH tới VPS Ubuntu 24.04.5, 2 vCPU, 3.848 MiB RAM. CRM chạy trước, FelixWeb và Felix Admin chạy cùng nhau sau đó. Mỗi lượt dùng PostgreSQL riêng, phục hồi schema và quyền từ bản xuất chỉ đọc, rồi áp dụng [SQL thử](2026-12-21-phan-quyen-va-rpc-vps.md) và tạo dữ liệu giả. Mạng Docker nội bộ không mở cổng công khai.

## CRM a84da4a

- Sáu tài khoản thử đăng nhập được. Sai mật khẩu và tài khoản bị khóa đều nhận 401.
- Hai chủ hồ sơ chỉ thấy dữ liệu của mình. Mở trực tiếp URL hồ sơ người khác không hiện dữ liệu hoặc ô sửa. Tài khoản chỉ có công cụ chuyển tới /tools/business-plan. Tài khoản không có hồ sơ thấy danh sách trống.
- SRBO thấy ba hồ sơ, không có nút sửa. Master admin thấy ba hồ sơ và ba nút sửa. Chưa kiểm tra qua giao diện việc chia sẻ theo nhóm hoặc nghiệp vụ tiền gửi.
- Hai tab cùng đổi tên một khách, tài khoản khác đổi tên khách của mình. Cả ba PATCH trả 200 và giao diện báo thành công. SQL giữ dấu thử 6 thay cho 5 trên hồ sơ đầu và giữ 7 trên hồ sơ thứ hai. Tải lại xác nhận 7.

## FelixWeb 1166764

Đăng nhập hợp lệ vào dashboard. Sai mật khẩu và tài khoản bị khóa vẫn ở trang đăng nhập, kể cả khi mở dashboard trực tiếp. Hai phiên độc lập cùng đổi tên hiển thị đều nhận 200. Sau khi tải lại, cả hai cùng thấy Lab Update 2, khớp SQL. Cả FelixWeb và CRM đều có thể mất thay đổi trước khi hai phiên sửa cùng trường.

## Felix Admin 3fb29a2

- Khách chưa đăng nhập bị chuyển về trang đăng nhập. API catalog và thống kê trả 401. Sai mật khẩu trả 401, Supporter nhận 403. Hai Admin đăng nhập được, đọc catalog và thống kê thành công.
- User vào được dashboard và đọc JSON WindowsIso (200). Giao diện cho sửa và xác nhận lưu, PUT trả 403 và hiện Unauthorized. SQL vẫn giữ bản của Admin. API quản lý khóa, người dùng, nhật ký, thống kê, thông báo, chat và giám sát đều trả 403. Cần xác nhận User có được phép xem JSON gốc hay không.
- Hai Admin cùng sửa WindowsIso từ v3 và cùng tạo OfficeIso từ v0. Mỗi lượt nhận một 200 và một 412. SQL xác nhận Windows v4 và Office v1, mỗi bảng chi tiết giữ đúng tên bên thắng. Bên còn lại thấy cảnh báo và nút tải lại.
- Nhật ký RPC ghi nhận 86 và 24 ms ở hai lần thành công, 25.002 và 25.001 ms ở hai lần bị từ chối. Máy chủ báo đang ghi, giao diện báo phiên bản đã thay đổi. Chưa xác định nguyên nhân chờ. Kết quả này xác nhận hành vi toàn luồng, chưa chứng minh nhánh kiểm tra phiên bản trong SQL trực tiếp trả lỗi.

## Giới hạn và hậu kiểm

Ba lần build thử bị dừng do giới hạn bộ nhớ container 870 MB. Bản chạy được build trên máy local rồi phục vụ trên VPS. Hai ứng dụng Next.js bỏ tải Google Fonts khi build thử. Hàm đăng nhập CRM dùng thư viện Supabase JS cài trong repo vì không tải được từ JSR. Không thử R2, tích hợp ngoài, thu hồi phiên đang mở hay tải lớn.

Không triển khai lên hệ thống hiện hành. Đã đóng SSH thử, dọn container, mạng và tệp thử. Sau khi dọn, hai cụm báo OK, /login trả 200, 20 container đang chạy, hai bộ hẹn giờ sao lưu và tải lên đều hoạt động. Đây là kiểm tra sau thử nghiệm, không đo độ trễ liên tục của hệ thống hiện hành.
