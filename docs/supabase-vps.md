# Vận hành hai dự án Supabase độc lập

## Bản riêng ngày 21/12/2026

Khi dựng lại Nginx, giữ cấu hình CORS trong `ingress.conf` của `candidate-ingress` cho cả crm và crm-db. Ẩn `Access-Control-Allow-Origin` từ upstream rồi trả đúng một giá trị theo danh sách tên miền CRM trong `$crm_allowed_origin`, kèm `Vary: Origin`. Kiểm tra cả GET và OPTIONS. Nếu chỉ kiểm tra OPTIONS sẽ bỏ sót tiêu đề trùng trên GET khiến các ứng dụng nhận phiên nhưng không tải được vai trò.

Đã gỡ 18 container Compose cũ, `fcc-web-drill` và hai mạng trống `crm_default`, `felix_default`. VPS giữ 11 container của bản riêng và `felix-remote-turn`. Hai thư mục dữ liệu PostgreSQL, Storage, bốn volume Docker và các bản sao lưu cũ vẫn còn. Cấu hình 19 container nằm trong `backup/old-container-config.age` và bản mã hóa ngoài VPS đã khớp SHA-256. Để dùng lại cụm cũ phải tạo lại container từ cấu hình và gắn đúng dữ liệu.

**Lưu ý sao lưu.** Hai bộ hẹn giờ cũ vẫn bật. Tệp `/etc/systemd/system/felix-backup.service.d/old-stacks.conf` yêu cầu cả `crm-db` và `felix-db` sẵn sàng. Trong lúc thiếu hai container này, tác vụ bỏ qua bước tạo bản sao cũ. Hệ thống chưa sao lưu định kỳ cho hai database của bản riêng. Cần cấu hình và thử phục hồi trước khi nhận dữ liệu thật phát sinh trên VPS.

Thư mục trên VPS là `/srv/private-release-20261221`. Hai database dùng thư mục `crm/data` và `felix/data`. Mạng Docker nội bộ `release21` có hai địa chỉ cố định. Cả 11 container mới dùng tiền tố `private-`, không xuất cổng ra Internet. Không chạy lệnh quản lý bộ Compose cũ để cập nhật bản này.

Trên máy quản trị đã có khóa và dấu xác thực máy chủ của Felix Control Center, chạy [Open-PrivateRelease.ps1](../scripts/vps/Open-PrivateRelease.ps1) bằng PowerShell 7 khi đường hầm đã đóng. Giữ cửa sổ đó mở trong lúc dùng. Máy này đã có đường hầm chạy nền trong phiên triển khai. Chỉ mở thêm khi bốn cổng trống.

| Ứng dụng | Địa chỉ trên máy quản trị |
|---|---|
| CRM | [Đăng nhập CRM](http://localhost:25100/login) |
| FelixWeb | [FelixWeb](http://localhost:25111/) |
| Felix Admin | [Đăng nhập quản trị](http://localhost:25112/login) |

Dùng đúng tên localhost để kiểm tra nguồn yêu cầu của Admin. Cổng 25101 dành cho API Felix. Nên dùng hồ sơ trình duyệt riêng vì cookie trên localhost có thể dùng chung giữa các cổng.

### Dữ liệu và giới hạn

- Bản sao một lần từ Cloud. CRM có 81 bảng public với 23.300 dòng, 750 khách hàng, 12 tài khoản Auth và 12 liên kết danh tính. Felix có 52 bảng public với 73.380 dòng, gồm 113 tài khoản ứng dụng. Tổng cộng 88 và 57 bảng khi tính thêm các schema nghiệp vụ, lịch sử migration và bảng danh tính đã chọn.
- Đối soát theo bảng bằng số dòng và MD5 của tập giá trị băm từng dòng JSONB đã sắp xếp. Sau migration bỏ qua cột ProfileVersion mới khi đối chiếu. Đã đổi 13 URL ảnh tài khoản trên bản Felix riêng sau bước đối soát. Kiểm tra SHA-256 của 47 tệp qua API và quyền riêng tư của 19 tệp.
- Không chuyển phiên GoTrue đang mở hoặc refresh token. CRM dùng GoTrue, PostgREST và hàm username-login đóng gói với Supabase JS. Chưa triển khai đủ các hàm Edge còn lại, Realtime hoặc các dịch vụ ngoài. Tắt lịch chạy, đăng ký GoTrue và thanh toán trên bản riêng. Không thử gửi email, thông báo, Drive, R2 hoặc thanh toán thật.
- Ảnh chụp hai cụm cũ và gói dữ liệu Cloud, mã, cấu hình đã mã hóa nằm trong thư mục backup của bản triển khai và thư mục Felix.ControlCenter.Backups/Supabase/private-release-20261221 trong LocalAppData của máy quản trị. Đã so khớp SHA-256 ba gói. Hai timer cũ chỉ phục vụ cụm cũ. Chưa thử khôi phục toàn bộ gói mới trên máy khác.

### Kiểm thử

Hai database thử nhân từ bản đầy đủ sau migration. CRM kiểm tra ba phiên sửa hai hồ sơ, một lần bị chặn. Người dùng thiếu mô-đun chuyển sang công cụ, sai mật khẩu nhận 401. Hai phiên FelixWeb sửa cùng tên chỉ ghi được một lần. User và Supporter nhận 403 khi đăng nhập Admin. Hai Admin cùng lưu Office ISO nhận 200 và 412 sau 480 và 801 ms. Đã xóa bản thử sau khi chuyển ứng dụng về database sạch.

Tải ngắn từ VPS tới các trang chủ và đăng nhập, chưa đo người dùng đăng nhập độc lập hoặc tải kéo dài. Với 5 luồng, 25 yêu cầu đều thành công, p95 là 259 ms. Với 20 luồng, 100 yêu cầu đều thành công, p95 là 403 ms và RAM khả dụng thấp nhất lấy mẫu là 1.052 MiB. Kết quả không dùng để suy ra sức chứa tối đa.

### Tải FelixWeb sau khi gỡ 19 container ngày 21/12/2026

Số đo bên dưới dùng giới hạn 0,45 vCPU. Sau phép đo, đã tăng riêng private-web lên 1,2 vCPU và cập nhật launch.sh trên VPS.

Hai lượt đo khi nghỉ dài 15 giây. CPU trung bình toàn VPS giảm từ 19,7% xuống 8,1%. Trung vị RAM khả dụng tăng từ 1.281 lên 2.845 MiB. Sau thử tải còn 2.759 MiB khả dụng, đĩa còn 34 GiB. Không có container nào trong số 12 container còn lại khởi động lại hoặc bị dừng do thiếu bộ nhớ.

Mỗi khách dùng kết nối riêng, đọc năm trang và gọi API phiên ẩn danh một lần. Hành trình gồm trang chủ, Windows hoặc Office, công cụ, phần mềm, hướng dẫn hoặc trang đăng nhập. P95 tính riêng cho lượt đọc trang. CPU gồm cả chương trình tạo tải trên VPS. Kết quả chỉ đo HTTP nội bộ có gzip, chưa gồm TLS, tải đủ tài nguyên trình duyệt, ghi thống kê, tải bộ cài hay thao tác tài khoản.

| Nhịp truy cập | Khách | Yêu cầu | Lỗi | P50 | P95 | CPU VPS | RAM khả dụng thấp nhất |
|---|---:|---:|---:|---:|---:|---:|---:|
| Dồn | 30 | 180 | 0 | 19 ms | 347 ms | 29% | 2.705 MiB |
| Dồn | 50 | 300 | 0 | 18 ms | 1.735 ms | 28% | 2.655 MiB |
| Dồn | 100 | 600 | 28 | 49 ms | 8.066 ms | 25% | 2.615 MiB |
| Rải đều | 50 | 300 | 0 | 17 ms | 132 ms | 11% | 2.626 MiB |
| Rải đều | 100 | 600 | 0 | 17 ms | 319 ms | 15% | 2.675 MiB |
| Rải đều | 150 | 900 | 0 | 25 ms | 3.737 ms | 19% | 2.738 MiB |
| Rải đều | 200 | 1.200 | 0 | 183 ms | 7.148 ms | 21% | 2.731 MiB |

Tải dồn cho khách vào trong 4 giây, nghỉ 2,5–6 giây giữa hai trang. Dừng tăng sau khi có lỗi ở 100 khách. Tải rải đều cho khách vào trong 22 giây, nghỉ 7,5–15 giây. Mỗi mức chỉ đo một lượt. Bộ tạo tải ở kịch bản dồn gộp các lỗi kết nối vào cùng một nhóm. Không thể quy toàn bộ lỗi cho hết thời gian chờ.

Container private-web bị giới hạn 0,45 vCPU. Ở 200 khách, bộ đếm nr_throttled tăng 419 trong 84 giây. Cần đo đối chứng giới hạn CPU nếu muốn xác định mức cải thiện. Kết quả gốc nằm trong load-20261221.jsonl và steady-20261221.jsonl ở thư mục bản riêng trên VPS.

## Bộ Compose ban đầu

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

## Khởi tạo trên Ubuntu 24.04 hoặc Debian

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

## Diễn tập nội bộ trên VPS Ubuntu 24.04.5

Thư mục /srv/felix-stage chỉ dành cho root. Hai thư mục stacks/felix và stacks/crm chứa cấu hình riêng. Không chép tệp .env hoặc dữ liệu volume về Git. Không chạy prepare.sh lần nữa trên thư mục đã có dữ liệu.

```bash
cd /srv/felix-stage
for project in felix crm; do
  bash source/scripts/vps/stack.sh "$PWD/stacks" "$project" check
  bash source/scripts/vps/stack.sh "$PWD/stacks" "$project" status
done
bash source/scripts/vps/verify.sh "$PWD/stacks"
```

Lệnh up chờ DB khỏe, thử kết nối bằng supabase_auth_admin qua TCP rồi mới chạy Auth và phần còn lại. Chỉ áp dụng cho lần chạy stack.sh up. Docker tự khởi động sau khi reboot cần thử riêng. Muốn dừng mà giữ volume, dùng stack.sh với lệnh stop cho từng dự án.

## Kiểm tra định tuyến web

Từ gốc CRM, chạy `node scripts/vps/stage-nginx.mjs D:/felix-platform/felix-web` để sinh cấu hình HTTP nội bộ trên 127.0.0.1:18080. Tên miền lấy từ lib/site.ts và domain/apps/app-sites.ts, quy tắc CRM lấy từ vercel.json. Cấu hình này dành cho diễn tập, chưa có TLS, proxy Supabase hay chứng chỉ Cloudflare.

Để kiểm tra, tạo thư mục thử trống trên Linux có thể ghi bởi tài khoản không đặc quyền. Chép bản sinh thành stage.conf, vercel.json, test-stage-nginx.py và bản chạy Node 24 tên node vào đó. Chạy `FELIX_NGINX=/usr/sbin/nginx python3 test-stage-nginx.py` trong thư mục thử. Phép thử thay đường dẫn CRM bằng hai tệp mẫu và dùng máy chủ Node trên loopback 18081 để kiểm tra Host, đường dẫn và query. Không dùng dữ liệu khách hàng. Sau kiểm tra, dọn thư mục thử.

Đã kiểm tra đăng nhập bằng khóa qua SSH, tắt xác thực mật khẩu và bật UFW. Người quản trị xác nhận có console cứu hộ. Chỉ cổng 22/tcp được cho phép từ ngoài trên IPv4 và IPv6. Docker chỉ gắn gateway vào localhost. Kiểm tra lại ánh xạ cổng sau mỗi lần đổi Compose. Kiểm tra thêm tình huống khởi động lại máy, giới hạn log, đăng nhập, Storage, cron, tích hợp ngoài và quyền ghi CRM. Giữ DNS và nguồn ghi production hiện tại đến khi đã nghiệm thu.

## Bản sao thử nghiệm trên Windows

Chạy PowerShell 7 từ gốc CRM. Hai script snapshot.sh và restore-check.sh trên VPS nằm trong /srv/felix-stage/source/scripts/vps. Dùng khóa Felix và tệp ghim máy chủ của tài khoản Windows hiện tại. Chỉ phục hồi bản sao tin cậy do chính máy này tạo.

```powershell
foreach ($project in 'felix','crm') {
    $file = & ./scripts/vps/Backup-Stage.ps1 -Project $project
    & ./scripts/vps/Backup-Stage.ps1 -Project $project -RestoreCheck $file
}
```

Tệp .fccdb nằm tại %LOCALAPPDATA%\Felix.ControlCenter.Backups\Supabase theo từng dự án. Tài khoản Windows hiện tại mã hóa bằng DPAPI và kiểm tra sau khi ghi. Bên trong có bản dump postgres và _supabase, roles.sql, cấu hình PostgreSQL, khóa, tệp môi trường, Storage và Edge Functions. Không đưa bản sao vào Git. Khi thử phục hồi, VPS tạo một container không có mạng, dùng image PostgreSQL của dự án, phục hồi hai DB vào hai đích trống, đối chiếu số bảng public, số tài khoản Auth và số đối tượng Storage rồi dọn container. Chưa áp dụng roles.sql, chủ sở hữu, quyền hay tệp Storage. Đây là thử phục hồi logic, chưa phải phục hồi toàn hệ thống.

Hai tác vụ Windows Felix Stage Backup felix và Felix Stage Backup crm chạy lúc 09:00 và 09:15 giờ Việt Nam trong phiên người dùng. Kiểm tra LastTaskResult và ngày tệp gần nhất. Tác vụ dùng bản script tại thư mục sao lưu và PowerShell đi kèm Codex. Khi thay đổi script hoặc cập nhật Codex, đối chiếu lại đường dẫn. Không tự xóa bản cũ. Dữ liệu nén giới hạn 128 MiB mỗi dự án. Dừng dùng cơ chế này trước khi chuyển production nếu chưa thay bằng hệ thống độc lập, có giới hạn lưu giữ, cảnh báo lỗi và khóa khôi phục ngoài máy Windows. Các bản dump và Storage không được chụp đồng thời.

## Bản riêng ngày 21/12/2026

Cụm ở `/srv/private-release-20261221` dùng hai PostgreSQL riêng. Các cổng 25100, 25101, 25111 và 25112 dùng để kiểm thử nội bộ. Bản gắn tên miền dùng Nginx trên 127.0.0.1:18081, qua Cloudflare Tunnel `felixhome-vps`. Kiểm tra kết nối tunnel tại 127.0.0.1:18417/ready. Không in cấu hình Nginx ra log vì có khóa kiểm thử tạm.

Mã nguồn nằm ở `scripts/vps/backup-private.sh`. Mỗi lần chạy, script đóng gói lại và kiểm tra site-prod, site-v2, web-prod và admin-prod. Chạy `bash backup-private.sh` trong thư mục cụm để tạo gói mã hóa. Kiểm tra bằng `bash restore-private-check.sh backup/<tên-gói>.age`. Bộ hẹn giờ `felix-private-backup.timer` chạy lúc 02:45 giờ Việt Nam. Cần chép gói đã kiểm tra ra máy khác và đối chiếu SHA-256. Giữ khóa trên VPS cho đến khi kiểm chứng quy trình phục hồi ngoại tuyến vì cả offline.sh và restore-private-check.sh đều cần khóa. Bộ thử phục hồi kiểm tra hai database và Storage, chưa dựng lại toàn bộ dịch vụ trên máy mới.

Kiểm tra các bản triển khai đang nhận lưu lượng trước khi quay lui. Các mốc sau được ghi nhận trước khi chuyển.

| Dịch vụ | Bản cũ |
|---|---|
| felix-web | `dpl_2Qx8k3aC8G2HbMDp8QE5zz4uegkB` |
| felix-admin | `dpl_F9G7H2oAvXKcqpb8hAnYgfsc2HjQ` |
| felix-api | `dpl_7tvtnS6bo8YwozMgf1kztdBndnfX` |
| felixhome-docs | `049b0f2d-0e8f-4e91-9742-ce3bcba23816` |
| felixhome-reports | `0989d9eb-e20a-46eb-b53d-c251bf637af4` |
| felixhome-workspace-portal | `70dad37c-fedf-4e88-8e1a-57a04eda7843` |

Ngày 21/12/2026 đã chuyển bốn tên miền chính sang tunnel felixhome-vps và mở hai API. Ba dự án Vercel đã nhận cấu hình production riêng. CRM phục vụ bản site-v2, các ứng dụng dùng chung phiên yêu cầu đăng nhập lại. Máy chủ nguồn giữ trigger vps_hold_20261221 khóa ghi. Lịch refresh-debt-groups-daily chỉ hoạt động trên VPS. Không chạy launch.sh của bản thử để khởi động lại hệ thống thật.

| Dịch vụ | Bản khi chuyển |
|---|---|
| felix-web | `dpl_GgWymVYd9AJfjfxmuNgcoHzuGUzJ` |
| felix-admin | `dpl_6MN1HZbLGMykBbKcS4wEUEpJ8D5K` |
| felix-api | `dpl_7tgdszGohKJKjv9qHgxP2eEiRS3F` |
| felixhome-docs | `842def84-eb0f-458e-9b87-ae6bc49eaf95` |
| felixhome-reports | `75fe2502-b696-4373-a79f-73c04b4c720d` |
| felixhome-office | `7d5c7326-6cce-4fef-a40b-45110164b141` |
| felixhome-tracuu | `0fc4a8a3-44bf-4209-9853-706d9f5a08e2` |
| felixhome-workspace-portal | `7125f59e-6165-4fe6-86a8-102fba0ef1d3` |

Trước khi chuyển, bốn bản ghi đều dùng DNS only và TTL Auto. Tên miền gốc dùng A 216.198.79.1. Ba CNAME www, admin và crm lần lượt trỏ tới 2ea1640f91755160.vercel-dns-017.com, cd75038a864aad94.vercel-dns-017.com và b7270f4baab9ef4d.vercel-dns-017.com.

Nếu VPS đã nhận dữ liệu mới, dừng ghi ở cả hai nơi và đối chiếu phần thay đổi trước khi trả lưu lượng về nguồn. Kiểm tra biến môi trường production riêng với bản đang chạy, tài khoản đăng nhập, dữ liệu tệp, API cũ và lịch nhóm nợ. Chỉ một nơi được chạy lịch.

## Sao lưu tự động trên VPS thử nghiệm

Hai timer systemd chạy độc lập với Windows. `felix-backup.timer` chạy lúc 02:15 giờ Việt Nam, gọi snapshot.sh cho Felix và CRM rồi mã hóa bằng age. `felix-upload.service` chạy ngay sau đó và thử lại mỗi giờ. Các tệp trong `/var/lib/felix-backup` chỉ được đánh dấu .verified khi bản tải lại từ bucket riêng tư felix-vps-backups khớp SHA-256. Sau khi xác nhận bản mới trên bucket, dịch vụ dọn bản cũ hơn 30 ngày theo từng dự án trong luna126/stage/ và trên VPS. Nếu lỗi kéo dài, hàng đợi có thể chiếm thêm dung lượng. Hai tác vụ Windows vẫn là bản phụ và có lịch lưu riêng.

Mã tại scripts/vps/automatic. Trên Ubuntu cài age, python3-venv và huggingface_hub 1.33.0 trong /opt/felix-backup/venv. Đặt script ở /opt/felix-backup, unit ở /etc/systemd/system. Ba thư mục cấu hình, mã và dữ liệu chỉ dành cho root. Giữ khóa age tại /etc/felix-backup/identity và xuất khóa công khai bằng age-keygen -y vào recipient cùng thư mục. Khi đổi token, chạy /opt/felix-backup/venv/bin/python /opt/felix-backup/enroll.py qua SSH tương tác. Không ghi token vào dòng lệnh. Bản khóa dự phòng được bảo vệ bằng DPAPI tại %LOCALAPPDATA%\Felix.ControlCenter.Backups\Supabase\vps-age.dpapi của người dùng hiện tại.

```bash
systemctl daemon-reload
systemctl enable --now felix-backup.timer felix-upload.timer
systemctl list-timers 'felix-*'
journalctl -u felix-backup -u felix-upload -n 30
```

Để thử phục hồi, tải đúng tệp .age từ bucket riêng tư, so SHA-256 với bản tại VPS nếu còn, rồi chạy trong Bash với pipefail. Thay tên dự án và đường dẫn cho đúng bản tải.

```bash
set -o pipefail
age -d -i /etc/felix-backup/identity "$archive" | bash /srv/felix-stage/source/scripts/vps/restore-check.sh "$project"
```

Giới hạn 128 MiB và phạm vi kiểm tra của snapshot.sh, restore-check.sh vẫn áp dụng. Chưa có cảnh báo ngoài VPS. Trước khi chuyển thật cần cất thêm khóa khôi phục độc lập với cả VPS và tài khoản Windows, thử phục hồi đầy đủ quyền và Storage, tách giờ build khỏi giờ phục hồi.

## Khôi phục FelixWeb khi mất VPS

Bản thử ngày 21/12/2026 tách dữ liệu và khóa thành hai loại tệp trong bucket riêng tư felix-vps-backups.

- `luna126/stage/felix-<UTC>.age` lưu hai DB, vai trò, cấu hình PostgreSQL, Compose, Storage, Edge Functions, mã đang triển khai ở web-drill/app, package-lock.json, build.env, runtime.env, ánh xạ avatar, danh sách image và mã tự động hóa. Giữ 30 ngày như trước. Bản hằng ngày trỏ tới gói image, thư viện và phông chữ riêng. Không lưu lịch sử Git, token Hugging Face hay bí mật production chưa từng có trên bản thử.
- `luna126/recovery/<sha256>.age` chứa khóa age đã mã hóa cho khóa SSH Ed25519 chuyên dùng, nằm ngoài lịch dọn bản sao. Khi thay khóa age phải bọc lại cho khóa công khai offline và thử giải mã trước khi chuyển. Không xóa bản bọc cũ khi còn bản sao phụ thuộc.
- Khóa riêng mở lớp ngoài nằm tại `%LOCALAPPDATA%\Felix.ControlCenter.Backups\Recovery\felix-offline`. Đây là tệp bí mật dùng được trực tiếp. Sao chép sang kho bảo mật độc lập hoặc USB mã hóa, cất tách khỏi bucket. Tệp .pub chỉ dùng để bọc khóa. Không dùng cặp khóa này để đăng nhập VPS.

- `luna126/offline/<id>.tar.age` lưu 10 image, thư viện đã cài cho Linux amd64 và tài nguyên phông chữ. Mỗi lượt sao lưu kiểm tra phiên bản bằng dấu vân tay của image, lockfile, layout và nội dung thư viện, CSS, media. Chỉ tạo gói mới khi có thay đổi. Dịch vụ kiểm tra SHA-256 sau khi tải lại. Bản cũ đã xác minh được giữ ít nhất 31 ngày từ lần dùng cuối để bao phủ lịch 30 ngày.
- `luna126/bootstrap/<id>.tar.age` lưu 6 gói cài đặt đã đối chiếu với chỉ mục APT. Khi nâng phiên bản công cụ, chạy lại `bash /opt/felix-backup/bootstrap.sh` rồi kiểm tra trạng thái upload. Gói này nằm ngoài giới hạn 128 MiB của bản dữ liệu.

### Phục hồi ngoại tuyến trên Ubuntu 24.04 amd64

Chọn bản sao từ felix-20261221T110238Z.age trở đi có offline.lock, bootstrap.lock và deno.tar. Bản này lưu cả thư viện JSR của Edge Functions. Chuẩn bị một máy quản trị tin cậy có age, Bash, tar, SSH và quyền đọc bucket. Kiểm tra khóa máy chủ qua console trước khi đặt DR_HOST. Dùng Ubuntu đã có Python 3, Bash, tar, systemd và các thư viện hệ thống thông thường. Cần đủ đĩa cho archive, image giải nén và PostgreSQL. Máy đích chỉ cần nhận tệp từ máy quản trị trong lúc dựng.

1. Tải bản trong luna126/stage về máy quản trị với tên snapshot.age. Tải khóa bọc thuộc luna126/recovery với tên wrapped.age và đối chiếu SHA-256 với tên gốc. Trong thư mục riêng quyền 700, dùng khóa felix-offline để đọc hai tệp chỉ dẫn. Không bật shell tracing.

```bash
set -euo pipefail
umask 077
unlock() {
  age -d -i ./felix-offline wrapped.age | age -d -i /dev/stdin "$1"
}
unlock snapshot.age | tar xz ./offline.lock ./bootstrap.lock
cat offline.lock bootstrap.lock
```

2. Tải đúng tên tệp ở cột thứ hai từ luna126/offline và luna126/bootstrap. Giữ nguyên tên, kiểm tra cả hai trước khi chuyển sang máy đích. Tệp bootstrap lưu bộ cài Docker Engine, Compose, containerd, runc, age và zstd của máy gốc. Không tự hạ phiên bản trên máy đã cài Docker. Nếu apt báo thiếu phụ thuộc hệ thống, chuẩn bị các gói còn thiếu đúng bản Ubuntu trước khi tiếp tục.

```bash
sha256sum -c offline.lock bootstrap.lock
assets=$(awk '{print $2}' offline.lock)
packages=$(awk '{print $2}' bootstrap.lock)
ssh "$DR_HOST" 'umask 077; mkdir /srv/fcc-dr && mkdir /srv/fcc-dr/debs /srv/fcc-dr/artifacts'
scp "$assets" "$packages" snapshot.age "$DR_HOST":/srv/fcc-dr/
unlock "$packages" | ssh "$DR_HOST" 'cd /srv/fcc-dr/debs && tar xf - && sha256sum -c packages.sha256'
ssh "$DR_HOST" 'cd /srv/fcc-dr/debs && apt-get -s --no-download install ./*.deb'
```

3. Kiểm tra kết quả mô phỏng cài đặt. Trên máy mới chưa có Docker, chạy `apt-get --no-download install ./*.deb` trong /srv/fcc-dr/debs. Tiếp theo chạy trên máy quản trị. Chỉ truyền khóa age qua stdin SSH. Giữ khóa riêng felix-offline ở máy quản trị.

```bash
age -d -i ./felix-offline wrapped.age | ssh "$DR_HOST" 'cd /srv/fcc-dr && umask 077 && bash -o pipefail -c "age -d -i /dev/stdin snapshot.age | tar xz"'
ssh "$DR_HOST" 'cd /srv/fcc-dr && sha256sum -c offline.lock bootstrap.lock'
unlock "$assets" | ssh "$DR_HOST" 'cd /srv/fcc-dr/artifacts && umask 077 && tar xf -'
```

4. Trên máy đích, kiểm tra các script trước khi chạy. Dùng Docker với kho image containerd tương thích máy gốc. Script dừng nếu tag đã tồn tại với mã khác. Nó chỉ sửa khai báo font trên bản giải nén, giữ nguyên mã nguồn đang chạy. Luồng này không cần npm registry, Google Fonts hay tải image trong lúc build.

```bash
cd /srv/fcc-dr
sha256sum -c checksums
tar xf automation.tar restore-felix.sh offline-fonts.py
bash -n restore-felix.sh
bash restore-felix.sh
curl -fsS --retry 5 --retry-connrefused -o /dev/null -w '%{http_code}\n' http://127.0.0.1:13021/login
```

Chỉ dùng cụm thử ở cổng loopback 13021 và 18021. Không chạy khi đã có cụm fccrestore. Không mở truy cập công khai tới thư mục phục hồi vì có dữ liệu đã giải mã. Dọn thư mục và cụm thử sau khi đối chiếu.

Đối chiếu dữ liệu, quyền, Storage và phiên đăng nhập trước khi mở lưu lượng. Script đổi đường dẫn avatar từ cổng 8001 sang 18021 trên bản thử. Kiểm tra lại đích nếu dùng tên miền khác. Máy thay thế cần cấu hình riêng SSH, UFW, TLS, bộ hẹn giờ và token Hugging Face mới. Script diễn tập không tự bật ghi production, đổi DNS hay đăng ký lịch thay VPS cũ. Bộ sao lưu có hạn mức nén 128 MiB mỗi dự án. Theo dõi kích thước và lỗi systemd khi thêm tài sản.
