# Chuyển CRM và FelixWeb sang VPS 2 vCPU, RAM 4 GiB, đĩa 50 GiB

Kế hoạch ngày 21/12/2026. Xem [nhật ký triển khai](../progress/2026-12.md) để biết kết quả chuyển dữ liệu, ứng dụng và DNS. Ngày 24/12 đã đối chiếu cấu hình Felix API và Admin trên VPS.

## Kiến trúc và phạm vi

Giữ hai dự án Supabase độc lập. Mỗi dự án có PostgreSQL 17, mạng Docker, volume, bộ khóa, tài khoản quản trị và bản sao lưu riêng. Chạy 9 container mỗi dự án. Chỉ bật Studio và Postgres Meta theo từng dự án khi quản trị qua đường hầm SSH. Kiểm tra lại sau khi khởi động máy để bốn container này không tự bật và API gateway vẫn hoạt động.

| Thành phần | Đích đề xuất | Cách phục vụ |
|---|---|---|
| CRM | crm.felixhome.tech | Nginx phục vụ dist, giữ đường dẫn và tên miền |
| FelixWeb | Các tên miền web hiện có và tên miền sản phẩm | Nginx chuyển đến Next.js trên 127.0.0.1:3000, giữ Host |
| API CRM | crm-db.felixhome.tech | Gateway CRM trên 127.0.0.1:8000 |
| API Felix | felix-db.felixhome.tech | Gateway Felix trên 127.0.0.1:8001 |
| Felix Admin và Review | admin.felixhome.tech, review.felixhome.tech | Nginx trên VPS chuyển đến candidate-admin |
| Felix API cho ứng dụng | felixhome.tech và www.felixhome.tech | Nginx chuyển /api/auth/auth, /api/catalog/catalog, /api/hash/check và /api/license/check đến container felix-api trên VPS. Hai địa chỉ vercel.app vẫn phục vụ riêng. |
| Dịch vụ ngoài VPS | Cloudflare Workers, R2 | Giữ nơi chạy hiện tại |

Hai tên miền API là đề xuất. Kiểm tra quyền quản lý DNS, bản ghi đang dùng và chứng chỉ trước khi tạo. Xác nhận danh sách tên miền thực tế ở Vercel và Cloudflare, kể cả các miền phụ. Không chuyển toàn bộ wildcard sang VPS.

### Căn cứ chọn cấu hình

Máy ảo Debian 13 có 3.922 MiB RAM khả dụng cho hệ điều hành, không swap. Khi chạy hai trang chủ và bốn truy vấn đọc REST, 20 luồng trong 30 giây, đỉnh RAM là 3.130 MiB với 22 container và 2.253 MiB với 18 container. Đĩa dùng 9,3 GiB. Đo lại trên VPS thật với bản Linux Node 24, tải ghi, sao lưu và các tác vụ nền. Lần thử trước dùng Node 20.19.2, trong khi felix-web/package.json yêu cầu 24.x. Máy ảo chưa chứng minh khả năng chạy liên tục. Một VPS hỏng sẽ làm gián đoạn cả hai dự án.

## 1. Sửa các điểm phụ thuộc trước khi thuê hoặc chuyển máy

Đường dẫn CRM tính từ CustomerManager. Các đường dẫn bắt đầu bằng felix- tính từ D:/felix-platform. Trước khi sửa tầng dữ liệu, tạo nhánh backup theo quy ước trong từng kho liên quan. Triển khai bản hỗ trợ cấu hình mới trên hệ thống cũ trước, vẫn trỏ về nguồn cũ và kiểm tra lại hành vi.

### CRM và các ứng dụng Cloudflare

| Tệp | Việc cần làm |
|---|---|
| src/lib/supabase.ts, src/lib/ai/geminiProxyClient.ts, src/lib/api/roomFiles.ts, src/lib/appraisal/readTemplate.ts | Đã đọc biến Vite. Đổi VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY khi build. Kiểm thử apikey và token người dùng qua Worker và Edge Functions. |
| apps/standalone/appraisal-files.js, report-files.js | Thay URL Cloud ghi cố định bằng env.SUPABASE_URL của từng Worker, giữ đuôi /rest/v1/rpc/ và /rest/v1/. Thiếu biến phải báo lỗi. Sửa hai tệp kiểm thử tương ứng. |
| apps/standalone/vite.config.js, wrangler.jsonc | envDir trỏ về gốc CRM. Build lại Office, Docs, Tra cứu và Reports bằng cấu hình mới. Giữ /appraisal/*, /api/chat-files và binding CHAT_FILES. Kiểm tra quyền đọc mẫu và tệp R2. |
| apps/workspace/src/access.js, tables.js, session.js | Đổi SUPABASE_URL và SUPABASE_ANON_KEY trên Worker. Kiểm tra đăng nhập, làm mới và xóa cookie Workspace riêng. |
| src/lib/sessionOrigins.ts, sharedSession.ts, sessionBridge.ts | Giữ crm.felixhome.tech, khóa felix-auth-v1 và tệp /src/session.html. Chỉ cho các miền Office, Docs, Tra cứu, Reports đã khai báo nhúng trang phiên. Kiểm tra đăng nhập lại khi token cũ hết hiệu lực. |
| vercel.json, vite.config.ts | Chuyển 42 redirect sang Nginx, giữ tham số động, query và trạng thái tạm thời. Ưu tiên tệp thật trước fallback SPA. Kiểm tra tải lại /customers, /admin/users/:userId và tệp phiên. |
| supabase/functions/ | Đưa cả _shared và bốn hàm sang runtime CRM. Giữ username-login cho phép gọi trước đăng nhập. Ba hàm admin-users, drive-token, gemini-proxy hiện bật verify_jwt. Kiểm thử từng hàm với và không có token, kể cả kiểm tra vai trò. Không tắt xác thực chung mà thiếu kiểm tra thay thế. |

Đối chiếu cấu hình Google Drive GDRIVE_OAUTH_*, GDRIVE_SA_*, thư mục và ổ dùng chung theo chế độ đang chạy, cùng ANTIGRAVITY_BRIDGE_*, ANTIGRAVITY_OWNER_USER_ID và ANTIGRAVITY_ALL_USERS. Kiểm tra kết nối từ VPS tới bridge, email, URL trả về và giới hạn CORS. Không chép khóa dự án cũ sang dự án khác.

### FelixWeb và ứng dụng phụ thuộc

| Tệp | Việc cần làm |
|---|---|
| felix-web/src/lib/supabase/publicConfig.ts, client.ts, admin.ts | Tách URL và khóa công khai khỏi hằng trong mã. Cấu hình NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY cho trình duyệt lúc build. Server đọc SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY riêng. Kiểm tra mọi nơi import publicConfig ở server. |
| felix-web/next.config.ts, src/domain/apps/app-sites.ts, src/domain/apps/felix-apps.ts | Giữ rewrite theo Host cho các tên miền sản phẩm thuộc felixhome.tech, redirect, header và cấu hình ảnh. Rà giới hạn tải lên, IP gốc và địa chỉ API mới. |
| felix-web/src/server/auth/accounts.ts, src/tests/settings-helpers.test.ts | Kiểm tra tải lên, đọc và xóa avatar. Chuyển URL cũ trong accounts.avatar_path bằng ánh xạ có thể đảo ngược, giữ đường dẫn object và query. Không thay chuỗi hàng loạt trong dữ liệu khác. |
| felix-web/src/app/api/payments/sepay/route.ts, src/app/api/track/route.ts | Track đang import publicConfig phía server. Chuyển sang SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY, giữ quyền ghi page_views của anon. Giữ IP qua proxy và TRACK_SALT. Kiểm tra URL webhook, xác thực và chống ghi nhận trùng bằng giao dịch thử. Rà cờ tính năng, Telegram, R2, REVALIDATE_SECRET và URL PDF trước build. |
| felix-admin/src/lib/supabase/publicConfig.ts, projectUrl.ts, admin.ts, monitorService.ts, src/app/database/page.tsx | Tách URL server khỏi cấu hình client. Thay mã dự án Cloud và liên kết Dashboard cũ. Kiểm tra màn hình giám sát khi Studio tắt. |
| felix-admin/scripts/day-len-r2.mjs, dong-bo-app-catalogs.mjs, xuat-genuine-hashes.mjs | Thay URL cố định bằng SUPABASE_URL và ghép đúng khóa Felix. Kiểm tra trên bản sao trước khi chạy lại lịch đồng bộ. |
| felix-api/api/auth/auth.js, catalog/catalog.js, hash/check.js, license/check.js | Đã dùng biến môi trường. Cập nhật URL và khóa ở nơi chạy. Thử đăng nhập, giấy phép, catalog, hash từ ứng dụng đã phát hành. |
| felix-office-tool/Felix.OfficeTool/Domain/Deploy/OfficeDeployApplicationCatalog.cs | IconBase trỏ trực tiếp tới ODT_icons ở Cloud. Chuyển sang URL ổn định, phát hành bản cập nhật. Giữ nguồn icon cũ cho bản đã cài đến khi xác minh mức sử dụng. |

Không đưa bí mật vào Git, log hoặc bản build trình duyệt. Lập bảng tên biến theo từng nơi chạy, đồng bộ mã, môi trường local, CI, Vercel và Workers liên quan. Thiếu biến phải báo lỗi. Quét cả mã và tệp build để tìm địa chỉ hai dự án cũ trước khi phát hành.

## 2. Dựng máy và diễn tập

1. Ghi lại DNS, TTL, phiên bản ứng dụng, cấu hình triển khai và lịch chạy hiện tại. Chọn cửa sổ bảo trì riêng cho từng dự án. Hạ TTL trước ít nhất một chu kỳ TTL cũ. Kiểm tra bản sao lưu ngoài VPS có thể khôi phục.
2. Dùng Ubuntu 24.04.5, Nginx, Docker Compose và Node 24 trên VPS đã chọn. Build trên CI Linux cùng kiến trúc, triển khai từng bản có thể quay lui. Không build Next.js trên VPS lúc phục vụ tải. Thiết lập xoay log, cảnh báo đĩa, RAM, lỗi HTTP, restart và sao lưu thất bại.
3. Ghim phiên bản image đã thử. Tách tên container, mạng, volume, JWT, mật khẩu, khóa mã hóa và cấu hình URL công khai. Không xuất PostgreSQL, pooler, Studio hoặc Meta ra Internet. Chỉ cho phép HTTPS tới các API cần dùng, hỗ trợ WebSocket Realtime, không cache phiên hoặc dữ liệu riêng. Hạn chế SSH theo nguồn quản trị. Kiểm tra từ ngoài máy.
4. Dựng hai bản sao cách ly. Vô hiệu lịch chạy, webhook, thanh toán, email và gửi thông báo thật khi thử. Cấu hình sao lưu mã hóa ngoài VPS cho từng DB, Storage và cấu hình cần khôi phục. Thử phục hồi vào đích trống, đo thời gian và mức mất dữ liệu chấp nhận được trước khi chuyển.

### Phạm vi sao chép và đối soát

| CRM | Felix |
|---|---|
| public, app_auth, app_team, app_deposits, private. Mốc thử 84 bảng dữ liệu, 23.616 dòng, 277 policy. | public. Mốc thử 52 bảng dữ liệu, 73.333 dòng, 3 policy. Kiểm tra tài khoản ứng dụng trong accounts và luồng cấp phép riêng. |
| Chuyển Auth đầy đủ theo phiên bản tương thích, giữ UUID, thông tin xác thực và liên kết identities. Kiểm tra 12 tài khoản, phân quyền và đăng nhập lại. Lần thử chỉ chép ID. | Chép nội dung tệp qua Storage API, giữ tên, loại nội dung và quyền truy cập. Mốc kiểm tra 14 avatars và 14 ODT_icons công khai, 19 felix-codex-private riêng tư. Kiểm tra felix-admin/src/lib/codex/cloudCache.ts. |
| Bật pg_cron, khôi phục đúng một lịch sau chuyển. Bật Realtime cho OfficeDocumentOps và report_messages. Kiểm tra đủ 4 Edge Functions và bí mật liên quan. | Có 13 bản ghi avatar_path chứa hostname cũ khi rà soát. Sao lưu ánh xạ cũ, kiểm tra liên kết mới, đối chiếu checksum cả 47 tệp và từ chối truy cập ẩn danh tới bucket riêng. |

Chốt lại số liệu tại thời điểm khóa ghi. So sánh từng bảng theo khóa và nội dung, sequence, khóa ngoại, index, trigger, function, GRANT, RLS, quyền mặc định, extension, lịch sử migration và Vault nếu có dùng. Không ghi đè schema hệ thống của bản đích một cách máy móc. Kiểm thử quyền người dùng thường, quản trị, ẩn danh và việc cách ly hai dự án. Đối chiếu tổng dư nợ và lịch trả theo hợp đồng, trạng thái đơn hàng và giấy phép. Giữ R2 hiện tại.

## 3. Chuyển từng dự án

1. **Felix trước.** Chỉ chuyển khi đã thử đủ phụ thuộc và có cách giữ tương thích với ứng dụng cũ. Tạm dừng ghi từ Web, Admin, API, script và ứng dụng khác. Có cơ chế lưu và xử lý lại webhook đến trong lúc bảo trì, tránh ghi nhận hai lần. Sao lưu cuối, đồng bộ lại DB và Storage, đối soát rồi chuyển đồng bộ cấu hình, ứng dụng và DNS. Kiểm tra từ bên ngoài trước khi mở ghi.
2. **CRM sau khi Felix ổn định.** Lặp lại với CRM, Workspace, các Worker và client đang mở. Dừng tác vụ nền nguồn, chốt DB và Auth, đối soát, chuyển cấu hình và DNS. Yêu cầu đăng nhập lại. Kiểm tra chia sẻ phiên, quyền chi nhánh, hồ sơ, hợp đồng, báo cáo, tệp, Drive, AI và Realtime giữa hai phiên. Chỉ bật cron ở một nơi.
3. Giữ nguồn cũ khóa ghi, kể cả với client dùng bundle cũ. Đối chiếu lưu lượng tới nguồn và đích, lỗi xác thực, dữ liệu và tải giờ cao điểm. Theo dõi ít nhất một chu kỳ sao lưu và lịch nghiệp vụ trước khi chuyển dự án kế tiếp. Chưa hủy Cloud hoặc Vercel khi còn phụ thuộc.

### Điều kiện mở ghi và quay lui

- Chạy kiểm thử liên quan theo từng kho, lint, kiểm tra kiểu và build. Kiểm tra trực tiếp bằng tên miền thật, TLS, WebSocket, tệp và API. Chạy lại tải 5 và 20 luồng trên VPS với cả hai dự án, thêm tải ghi thử, sao lưu và kiểm tra sau reboot. Đề xuất giữ tối thiểu 512 MiB MemAvailable khi thử tải, không OOM, không restart ngoài dự kiến. Nếu thiếu RAM kéo dài, nâng RAM trước khi vận hành.
- Dừng chuyển khi lệch dữ liệu, sai quyền, mất đăng nhập, lỗi thanh toán hoặc chưa khôi phục được backup. Trước khi mở ghi, trả cấu hình, DNS và bản build cũ, xác minh nguồn rồi mới mở lại ghi và lịch chạy.
- Nếu đích đã nhận ghi, khóa cả hai phía, sao lưu đích, đồng bộ ngược phần thay đổi gồm Auth, tệp, giao dịch và webhook. Đối soát xong mới chuyển lại nguồn. Nếu chưa chứng minh đồng bộ ngược an toàn, giữ bảo trì và sửa tại đích. Không chỉ đổi DNS sau khi phát sinh dữ liệu mới.

## Diễn tập nội bộ ngày 21/12/2026

Đã đọc dữ liệu Felix từ Cloud trong giao dịch chỉ đọc và dùng chung snapshot với pg_dump. Bản thử trên VPS khớp số dòng và mã băm nội dung từng bảng public trước khi sửa URL, tổng cộng 52 bảng và 73.362 dòng. Nguồn không có auth.users ở lần kiểm tra. Truy vấn từ container web tới PostgREST đếm được 113 dòng accounts.

Đã chép 14 avatars, 14 ODT_icons và 19 felix-codex-private qua Storage API. Cả 47 tệp khớp SHA-256 sau khi tải lại. Đã đọc công khai 28 tệp, 19 tệp riêng từ chối cả URL công khai và client ẩn danh. Đã kiểm tra 13 URL avatar sau khi thay hostname trên bản thử. Ánh xạ cũ nằm ở /srv/felix-stage/web-drill/avatar.csv.age. URL loopback chỉ dành cho diễn tập. Trước khi chuyển thật cần tạo lại URL theo tên miền đã duyệt.

Đã dựng FelixWeb 1166764 bằng Node 24 trong Docker. Container fcc-web-drill dùng mạng felix_default, chỉ nghe trên máy chủ ở 127.0.0.1:3001. Gateway Felix ở 127.0.0.1:8001. Để xem từ xa, chuyển tiếp cả hai cổng cùng số qua SSH. Tài khoản bật bằng cờ 1, thanh toán tắt. Trang chủ, /login và /api/auth/me trả 200. Không có phiên thì /dashboard chuyển sang /login, /api/presets/test trả 401. Đã thử ghi, đọc và xóa avatar qua SDK trong container, còn đúng 47 tệp.

Hai bản sao mới nhất từ Hugging Face phục hồi logic thành công. Đã đối chiếu từng byte của 47 tệp trong kho lưu trữ Felix với volume hiện hành. Cả hai stack qua verify.sh. Khi build đồng thời với phục hồi, RAM khả dụng có lúc còn 458 MiB, khi web chạy sau build còn 1.603 MiB. Tách hai tác vụ khi thử tải tiếp.

Chưa chuyển production. Cần thử đăng nhập thật bằng tài khoản thử, quyền theo vai trò, Admin, thanh toán và webhook trong môi trường thử, phục hồi đầy đủ quyền và Storage, thử tải và reboot. Chưa cấu hình tự khởi động cho container web diễn tập. Không chuyển DNS hoặc CRM trước khi đạt điều kiện ở trên.

## Kiểm tra FelixWeb sau khôi phục

Ngày 21/12/2026, tải lại bản felix-20261221T102507Z.age từ bucket riêng tư, đối chiếu với bản gốc, giải mã và kiểm tra checksum. Tạo cụm fccrestore trên mạng riêng. Phục hồi cấu hình PostgreSQL, vai trò, hai DB postgres và _supabase, giữ chủ sở hữu và quyền khi chạy pg_restore. Khôi phục volume Storage và cấu hình Compose. Đổi tên cụm và cổng để không trùng cụm gốc. Cả 9 dịch vụ báo healthy.

- Trước khi ghi thử, 52 bảng public có 73.362 dòng, khớp mã băm nội dung từng bảng với cụm Felix ban đầu. Đối chiếu quyền, chủ sở hữu và cờ RLS của pg_class trong public cùng chính sách pg_policies đều khớp. Kiểm tra byte của volume Storage, tải lại đủ 47 tệp qua API. Đọc công khai 28 tệp, cả 19 tệp riêng đều từ chối truy cập ẩn danh.
- Web dùng bản sao thư mục ứng dụng, thư viện và cấu hình thử sẵn trên VPS. Dựng lại bằng Node 24, bật thanh toán với khóa webhook thử, chỉ mở cổng loopback. Sau khi khởi động lại container web, /login trả 200. Chưa thử mất cả máy, khôi phục khóa từ DPAPI hoặc reboot VPS.
- Đăng nhập bằng biểu mẫu của User, Supporter và Owner đều tạo phiên đúng danh tính. Khách vào dashboard được chuyển sang đăng nhập. User nhận trang 404 của Next.js khi mở /supporter dù luồng HTTP đã trả 200. Supporter và Owner đọc được nội dung. Khóa tài khoản khiến API phiên trả user rỗng và RPC từ chối tạo đơn. Client ẩn danh thấy 0 dòng trong accounts, web_sessions và payment_orders.
- Tạo đơn bằng web_create_payment_order. API chỉ trả đơn cho người mua, khách nhận 401, hai vai trò khác nhận 404. Webhook thiếu xác thực bị từ chối, tiền ra bị bỏ qua, thiếu một đồng chuyển NEEDS_REVIEW. Đúng số tiền chuyển PAID và kích hoạt tài khoản. Gửi lại không đổi hạn. Năm lệnh tạo đơn song song cùng tài khoản cho một đơn chờ và bốn đơn hủy. Năm webhook đồng thời cùng mã giao dịch cho một paid và bốn duplicate. Chưa thực hiện giao dịch ngân hàng, quét QR hoặc gọi SePay thật.

| Luồng | Yêu cầu | Sai kỳ vọng | p50 | p95 | Chậm nhất | Yêu cầu/giây |
|---|---:|---:|---:|---:|---:|---:|
| 5 | 50 | 0 | 78 ms | 189 ms | 221 ms | 53 |
| 20 | 200 | 0 | 271 ms | 823 ms | 1.005 ms | 58 |

Đo nội bộ bằng một phiên User thử, mỗi luồng gửi 10 yêu cầu tới trang chủ, đăng nhập, dashboard và API phiên. Lần đầu đếm nhầm chuyển hướng /login hợp lệ. Bảng dùng lần đo lại, kiểm tra đích chuyển hướng /dashboard. RAM khả dụng thấp nhất lấy mẫu mỗi 250 ms là 642 MiB. Cả 29 container không ghi nhận OOM hoặc restart trong phép đo. Đây là tải ngắn, chưa đo nhiều phiên độc lập, TLS hoặc tải kéo dài.

Sau khi dọn cụm phục hồi, verify.sh báo crm OK và felix OK, web ban đầu trả 200 ở /login, hai timer hoạt động, RAM khả dụng 1.718 MiB. Chưa chuyển DNS. Trước khi vận hành cần lưu riêng phiên bản mã, cấu hình web và khóa khôi phục ngoài VPS, dựng lại trên máy sạch, kiểm tra các tích hợp thật và tải kéo dài.

## Diễn tập mất dữ liệu và mã web ngày 21/12/2026

Đã tải felix-20261221T103900Z.age và khóa bọc từ Hugging Face, mở lớp ngoài bằng khóa riêng trên Windows, giải mã qua SSH. Không dùng khóa giải mã gốc tại /etc/felix-backup trong bước phục hồi. Thư mục /srv/fcc-dr ban đầu trống, dùng volume và mạng Docker mới. Tái sử dụng Ubuntu, Docker, 10 image đã đối chiếu mã định danh và công cụ tải Hugging Face trên cùng VPS. Chưa thử trên máy trắng thực sự.

Đã cài 353 gói từ lockfile sau khi giảm số kết nối vì ECONNRESET. Build cô lập mạng thất bại do cần tải JetBrains Mono và Plus Jakarta Sans. Build có mạng thành công. Đối chiếu trước khi ánh xạ lại URL cho thấy 52 bảng public với 73.362 dòng, ACL và chính sách RLS khớp. 9 dịch vụ healthy, trang chủ trả 200, 3 vai trò đăng nhập được và nội dung Supporter phân quyền đúng. Đã kiểm tra 47 tệp, quyền riêng tư và 13 avatar. Thanh toán giữ tắt theo cấu hình sao lưu.

Bản felix-20261221T104309Z.age khoảng 21 MiB chứa cùng web.tar và bổ sung script phục hồi. Dịch vụ đã tải lại và kiểm tra SHA-256. Đã chạy các bước phục hồi riêng lẻ và bash -n trên script tổng hợp, chưa chạy lại toàn bộ script một lượt trên máy mới. Đã dọn cụm thử. Cụm gốc còn 113 tài khoản, /login trả 200. Tham khảo [quy trình](../supabase-vps.md#khôi-phục-felixweb-khi-mất-vps).

## Phục hồi ngoại tuyến ngày 21/12/2026

- Gói luna126/offline trên Hugging Face có 2.050.087.784 byte, gồm 10 image, node_modules, CSS và WOFF2. Gói luna126/bootstrap có 90.380.008 byte, gồm 6 gói Ubuntu 24.04 amd64. Tải lại cả hai và đối chiếu SHA-256 đạt. Lần chạy kế tiếp dùng lại gói offline, tệp dữ liệu hằng ngày vẫn khoảng 21 MiB.
- Dùng Docker daemon riêng trên cùng VPS, kho containerd trống, không có đường mặc định ra Internet. Đối chiếu 10 mã image sau khi nạp. Build với network none hoàn tất, TypeScript qua, không chạy npm ci hay tải Google Fonts. Đã đọc CSS từ web, tải và đối chiếu đủ 10 WOFF2 bằng SHA-256.
- Bản 10:53:21 UTC thiếu bộ đệm JSR của @panva/jose nên Edge Functions không khởi động được. Bản 11:02:38 UTC đã bổ sung deno.tar, đã tải lại khớp SHA-256. Đã so web.tar và offline.lock giữa hai bản, xóa container và volume Deno của cụm thử rồi phục hồi riêng phần này theo script mới. Cả 9 dịch vụ Supabase khỏe, web trả 200, ba vai trò đăng nhập được và phân quyền đúng. Đối chiếu 52 bảng, 73.362 dòng trước khi tạo tài khoản thử, chuẩn hóa cổng avatar khi so sánh. Đọc được 47 tệp Storage, kiểm tra quyền riêng tư của 19 tệp.
- Dùng bản mã hóa trên VPS để bắt đầu dựng trong khi tải lại từ bucket. Sau đó đối chiếu cả gói tải về với offline.lock. Khóa giải mã trong lần này lấy từ bản DPAPI trên máy quản trị. Lần trước đã thử mở khóa bọc của bucket. Chưa chạy lại từ đầu bằng duy nhất bản 11:02:38 trên một VPS khác. Đã mô phỏng cài gói bằng apt-get -s --no-download trên máy đã có công cụ, chưa thử cài mới hệ điều hành. Xem [hướng dẫn phục hồi](../supabase-vps.md#phục-hồi-ngoại-tuyến-trên-ubuntu-2404-amd64).
