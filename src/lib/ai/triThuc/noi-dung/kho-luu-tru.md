---
id: kho-luu-tru
tieuDe: Kho lưu trữ
moTa: Kho tệp Google Drive: tải lên, tệp trùng, bảng truyền tệp, tải về, quyền, cấu hình
nhom: Hệ thống
tuKhoa: [kho lưu trữ, kho, tải lên, tải về, tệp trùng, ghi đè, bảng truyền tệp, thử lại, zip, cấu hình kho]
trang: [/storage, /admin/storage]
nguon: [src/lib/drive/driveDuplicates.ts, src/lib/drive/driveClient.ts, src/lib/transferRows.ts, src/lib/storageRepos.ts, src/hooks/useArchiveUpload.ts, src/components/views/StorageManagementView.tsx, src/components/storage/TransferPanel.tsx, src/components/storage/UploadDuplicateDialog.tsx, src/components/storage/StorageReposSection.tsx]
---
# Kho lưu trữ

Tệp nằm trong Shared Drive.

## Nhận diện khách hàng
Nhắn “Vào kho tìm hồ sơ của [họ tên]” hoặc “Vào kho tìm hồ sơ CIF [mã CIF]”. Felix tìm theo tên và đường dẫn cả trong thư mục con được cấp quyền, đọc tệp và lập nháp để duyệt. Trùng tên thì thêm CIF.

Mở PDF hoặc ảnh, bấm **AI nhận diện khách hàng**. Hồ sơ định giá đọc ô “Khách hàng vay” và dòng “Địa chỉ mới”. Tra theo CIF, CCCD/CMND hoặc tên trong phạm vi tài khoản. Khớp tên chỉ là gợi ý.

## Kho và quyền
- Chọn Kho chung hoặc kho cá nhân ở cột “Kho”. Master Admin chọn thêm “Kho của người dùng khác”, được tải lên và xóa ở mọi kho.
- Người khác tải lên Kho chung và kho riêng, chỉ xóa ở kho riêng. User Admin xóa được cả ở Kho chung.
- Cần thêm kết nối Drive có quyền ghi.

## Tải lên
Kéo thả tệp hoặc thư mục vào trang, hoặc dùng "Tải lên tệp", "Tải lên thư mục".

## Tệp trùng tên
So tên (không phân biệt hoa thường) với tệp đã có ở đúng thư mục đích rồi hỏi từng tệp:
- Bỏ qua: mặc định khi cùng dung lượng (khả năng cao là cùng tệp).
- Giữ cả hai (tệp mới đổi tên): mặc định khi khác dung lượng.
- Ghi đè: thay nội dung tệp cũ, giữ mã và tên; không chọn sẵn. Không có với tệp Google Docs, Sheets, Slides, chọn thì coi như giữ cả hai.
Có "Áp dụng lựa chọn của tệp đầu tiên cho tất cả", "Hủy tải lên".

## Bảng truyền tệp
Ở đáy trang, các tab Tất cả, Đang chạy, Hoàn tất, Bỏ qua / Lỗi có số lượng.
- Hủy tệp đang chờ ngay, tệp đang tải dừng ở lần gửi kế tiếp.
- Thử lại tệp lỗi hoặc đã hủy khi không có đợt khác và còn tệp gốc trong bộ nhớ. Tải lại trang sẽ mất tệp gốc. Thử lại giữ lựa chọn ghi đè.
- Dọn bằng “Xóa danh sách đã xong”.

## Tải về, xóa
“Tải về” một tệp qua trình duyệt, chỉ “Tải về (ZIP)” thư mục hiện trong bảng. Có thể đổi tên, di chuyển và khôi phục tệp đã xóa từ thùng rác Shared Drive.

## Cấu hình kho (/admin/storage)
Chỉ Master Admin. "Thêm repo" tạo thư mục mới trong Shared Drive hoặc đăng ký thư mục đã có; Gỡ repo không xóa thư mục trên Drive. "Kiểm tra kết nối Google Drive" báo bước lỗi.

## Chỗ dễ sai
- Ghi đè bằng tệp 0 byte không làm được: báo lỗi "Không ghi được tệp rỗng lên Google Drive" ở riêng tệp đó.
