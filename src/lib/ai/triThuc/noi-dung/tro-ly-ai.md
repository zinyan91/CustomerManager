---
id: tro-ly-ai
tieuDe: Trợ lý AI
moTa: Kích hoạt khóa Gemini, bộ nhớ dài hạn, tra cứu và đề xuất thao tác dữ liệu
nhom: Hệ thống
tuKhoa: [trợ lý ai, kích hoạt, đổi khóa, gemini, bộ nhớ, quyền hạn, cập nhật]
trang: [/admin/ai]
nguon: [src/lib/ai/geminiClient.ts, src/lib/ai/geminiJson.ts, src/lib/ai/geminiProxyClient.ts, src/lib/ai/userMemory.ts, src/lib/ai/actionProposals.ts, src/lib/api/aiConfigApi.ts, src/hooks/useAiKeyConfig.ts, src/components/views/AiConfigView.tsx]
---
# Trợ lý AI

Mọi lượt chat và đọc tài liệu đi qua Supabase Edge Function `gemini-proxy` bằng phiên đăng nhập hiện tại; trình duyệt không giữ hay gửi khóa Gemini.

## Phạm vi trả lời và quyền hạn
- Trợ lý AI trả lời tự do cả câu hỏi chuyên môn ngân hàng lẫn các chủ đề ngoài hệ thống (công nghệ, lập trình, Excel, soạn thảo, dịch thuật, đời sống) không gò trong `tri-thuc`.
- Dữ liệu chung (lãi suất cho vay/huy động, COF, biểu phí QĐ 2932, chính sách thẻ, MĐSDV, blog nghiệp vụ) mọi tài khoản đều tra cứu được.
- Dữ liệu nhạy cảm (khách hàng, báo cáo đơn vị, KPI, Văn thư, kiểm soát sau vay) kiểm tra đúng quyền module của tài khoản qua `allowedModules` và RLS.

## Bộ nhớ dài hạn và thao tác dữ liệu có xác nhận
- Tài khoản đăng nhập có thể lưu ghi chú dài hạn xuyên suốt các đoạn chat qua nút Bộ nhớ hoặc dặn AI ghi nhớ (`quanLyBoNho`).
- Khi yêu cầu tạo/sửa dữ liệu (khách hàng, TSĐB, tiến độ hồ sơ, kiểm soát sau vay, blog), AI lập thẻ chờ duyệt (`deXuatCapNhatDuLieu`) và chỉ ghi CSDL sau khi người dùng bấm **Xác nhận lưu**.

## Kích hoạt và đổi khóa (/admin/ai)
- Chỉ Master Admin mở được mục Quản trị → Trợ lý AI; khóa được kiểm tra với Google rồi lưu vào `SystemSecrets`.
