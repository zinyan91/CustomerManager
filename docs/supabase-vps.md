# Vận hành hai dự án Supabase độc lập

Bộ Compose chạy trên Linux, mỗi dự án có chín container thường trực. Đây là môi trường mới, chưa có dữ liệu ứng dụng. Xem [kế hoạch chuyển và quay lui](plans/2026-12-21-crm-felixweb-vps.md) trước khi đổi địa chỉ kết nối.

## Giữ Supabase Cloud khi phát hành mã mới

Trước khi push vào nhánh tự triển khai, đối chiếu cấu hình Production và Preview với từng dự án. Các biến public của FelixWeb phải có giá trị ngay khi build. Không lấy khóa quản trị làm khóa public. Thay đổi địa chỉ yêu cầu build lại các ứng dụng có mã trình duyệt.

| Nơi chạy | Cấu hình cần có |
|---|---|
| CRM và bản build standalone | Giữ VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY |
| Worker Docs và Reports | Đặt SUPABASE_URL riêng cho từng môi trường docs và reports của apps/standalone/wrangler.jsonc, cùng địa chỉ với VITE_SUPABASE_URL. Dùng binding được lưu trên Worker trước khi phát hành. Thiếu biến sẽ trả 503 cho yêu cầu đã xác thực. |
| Workspace | Giữ SUPABASE_URL và SUPABASE_ANON_KEY của CRM |
| FelixWeb | SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY phía server. NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY tương ứng cho trình duyệt. Khóa công khai cần có dạng sb_publishable_. |
| Felix Admin, Felix API, script đồng bộ | SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY của Felix. Các script chạy với node --env-file=.env.local. |
| Office Tool | Giá trị mặc định của FelixSupabaseUrl trong tệp dự án giữ Cloud hiện tại. Khi chuyển, truyền -p:FelixSupabaseUrl=https://felix-db.felixhome.tech khi build và publish, rồi kiểm tra icon. |

Dùng admin.felixhome.tech và download.felixhome.tech. Mã đọc manifest cũ chuyển đường dẫn tải sang miền mới. Bản Android đã cài không tự nhận thay đổi mã. Cần phát hành lại ứng dụng, kiểm tra liên kết APK trên trang đăng nhập và cung cấp cách tải trực tiếp cho người dùng không còn cập nhật được.

## Khởi tạo trên Debian

Chạy từ gốc CustomerManager trên máy có Bash, curl, jq, OpenSSL, Node.js, Docker và Compose hỗ trợ !override và !reset. Đã thử với Compose 2.26.1. Dùng bộ mã đã kiểm tra, gồm scripts/vps và supabase/functions. Không chép .env của máy phát triển lên VPS.

```bash
sudo bash scripts/vps/prepare.sh /srv/felix-supabase
```

Chỉ chạy một lần với đường dẫn chưa tồn tại. Script lấy tệp Docker từ [phiên bản Supabase đã ghim](https://github.com/supabase/supabase/tree/8b8c6907480dfefbc8a895654081defb1e579a63/docker), tạo hai bộ khóa độc lập và sao chép bốn hàm CRM. Cấu hình gốc nằm trong base.yml, phần thay đổi nằm trong isolated.yml của mỗi thư mục. Khi cập nhật mã, không tạo lại khóa hay thay thư mục dữ liệu.

- Từng thư mục crm và felix có .env riêng. Mặc định API chỉ dùng localhost. Trước khi dùng tên miền thật, đặt SUPABASE_PUBLIC_URL thành địa chỉ HTTPS của gateway, API_EXTERNAL_URL thành cùng địa chỉ kèm /auth/v1, SITE_URL thành địa chỉ ứng dụng và rà ADDITIONAL_REDIRECT_URLS, SMTP, đăng ký tài khoản. Đăng ký công khai mặc định tắt.
- Điền biến Drive và bridge cần thiết trong crm/functions.env. Tệp này chỉ dành cho Edge Functions. Kiểm tra lại tên hàm và xác thực khi cập nhật runtime. Ngoại lệ duy nhất của CRM là username-login, các hàm khác kiểm tra JWT.
- Giữ toàn bộ thư mục triển khai ngoài Git. Bảo vệ cả bản sao .env.old. Không in kết quả config chứa khóa. Sao lưu riêng DB, tệp, khóa và cấu hình ở ngoài VPS trước khi nhập dữ liệu.
- Dành tên dự án Docker crm và felix cho hai bộ dịch vụ. Kiểm tra không trùng với dự án khác trên máy. Chỉ gateway được xuất ra localhost, CRM dùng 8000 và Felix dùng 8001. Proxy công khai chỉ chuyển tiếp các tuyến API cần thiết. Không chuyển toàn bộ đường dẫn gốc vì gateway còn phục vụ Studio và API quản trị.

```bash
root=/srv/felix-supabase
for project in crm felix; do
  sudo bash scripts/vps/stack.sh "$root" "$project" check
  sudo bash scripts/vps/stack.sh "$root" "$project" up
  sudo bash scripts/vps/stack.sh "$root" "$project" status
done
sudo bash scripts/vps/verify.sh "$root"
```

verify.sh kiểm tra khóa tách biệt, chín container mỗi bên, cổng, sức khỏe, PostgreSQL và Auth. Khi khởi động lại máy, chờ dịch vụ ổn định rồi kiểm tra. Nếu số lần khởi động lại tăng liên tục, xem log và xử lý trước khi mở ghi.

## Quản trị theo nhu cầu

Dùng admin-on cho một dự án, truy cập qua đường hầm SSH tới cổng gateway tương ứng, sau đó admin-off. Chạy verify khi cả hai bộ quản trị đã tắt.

```bash
sudo bash scripts/vps/stack.sh /srv/felix-supabase crm admin-on
sudo bash scripts/vps/stack.sh /srv/felix-supabase crm admin-off
sudo bash scripts/vps/verify.sh /srv/felix-supabase
```

Lệnh stop của stack.sh dừng đúng dự án được chọn và giữ volume. Sau khi sửa cấu hình, dùng up cho dự án đó. Việc kiểm tra container không thay thế đối soát dữ liệu, đăng nhập, quyền RLS, tệp, tác vụ nền và sao lưu.
