---
id: tro-ly-ai
tieuDe: Trợ lý AI
moTa: Kích hoạt khóa Gemini phía máy chủ và gọi Trợ lý AI qua proxy bảo mật
nhom: Hệ thống
tuKhoa: [trợ lý ai, kích hoạt, đổi khóa, gemini, quản trị ai]
trang: [/admin/ai]
nguon: [src/lib/ai/geminiClient.ts, src/lib/ai/geminiJson.ts, src/lib/ai/geminiProxyClient.ts, src/lib/api/aiConfigApi.ts, src/hooks/useAiKeyConfig.ts, src/components/views/AiConfigView.tsx]
---
# Trợ lý AI

Mọi lượt chat và đọc tài liệu của Trợ lý AI đi qua Supabase Edge Function `gemini-proxy` bằng phiên đăng nhập hiện tại; trình duyệt không giữ hay gửi khóa Gemini.

## Kích hoạt và đổi khóa (/admin/ai)
- Chỉ Master Admin mở được mục Quản trị → Trợ lý AI.
- Khi hệ thống đã có khóa hợp lệ ở máy chủ, trang chỉ hiển thị trạng thái **Đã kích hoạt** cùng nút **Đổi khóa** và không hiển thị lại khóa cũ.
- Bấm **Đổi khóa** để nhập khóa mới; máy chủ kiểm tra trực tiếp với Google rồi mới lưu vào bảng `SystemSecrets` (khóa kín với client).
