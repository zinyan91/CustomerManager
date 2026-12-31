# Report chat icons Implementation Plan

**Mục tiêu:** Chèn emoji tại con trỏ, chọn và gửi sticker động, dùng lại mục gần đây, đổi bộ và thả sáu cảm xúc.
**Phạm vi:** LÀM theo thiết kế đã duyệt trong chat. Nhập ảnh gốc từ máy, giữ nguyên dữ liệu ảnh. KHÔNG LÀM giả hình Zalo, đổi quyền đọc, triển khai production.
**Tệp dự kiến chạm:** theo ba bước bên dưới.
**Tầng:** React/Radix ở components/reports, IndexedDB và trạng thái ở hooks, Supabase ở lib/api, RPC trong migration.
**Kiểm chứng bằng gì:** Vitest jsdom và PGlite trước và sau, npm test, npm run lint, npm run build, kiểm tra giao diện.
**Rủi ro đã biết:** chưa có ảnh Zalo, mất nháp khi gửi ảnh, tài khoản bị khóa hoặc tin bị ẩn, cập nhật đồng thời.

- [x] 1. ReportChat.test.tsx và reportChatRls.test.ts đã thêm kiểm tra chèn, lịch sử, đổi và bỏ cảm xúc, quyền đọc. Đang chạy npx vitest run ReportChat trước khi thêm RPC.
- [x] 2. Trước sửa 3 lỗi mới, 11 qua. 20261231130000_chat_reactions.sql cập nhật JSONB nguyên tử theo auth.uid, lib/reportChat.ts, lib/api/reportChat.ts, useReportChat.ts, ReportChat.tsx, RoomMessageList.tsx và RoomReactions.tsx đồng bộ qua UPDATE. Đang kiểm tra RPC trước bước 3.
- [x] 3. ChatPicker.tsx, ReportChat.tsx, RoomFile.tsx, useChatPacks.ts và idb-keyval lưu ảnh theo người dùng, gửi riêng qua uploadRoomFile. 15/15 kiểm thử chat đạt, build đạt. Chưa có ảnh gốc Zalo và chưa kiểm tra trên trình duyệt thật.
