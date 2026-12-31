# Felix routing Implementation Plan

**Mục tiêu** Felix trả lời đúng chủ đề ngay từ lượt đầu.
**Phạm vi** Chặn tra cứu Văn thư ngoài ý định, giữ tra cứu rõ ràng và câu nối tiếp. Không đổi phép tính, dữ liệu hay quyền.
**Tệp dự kiến chạm** src/lib/ai/systemContext.ts, src/hooks/useAiAssistant.ts, src/hooks/__tests__/useAiAssistantDocs.test.tsx.
**Tầng** Logic thuần TypeScript ở lib, điều phối React ở hook.
**Kiểm chứng bằng gì** Vitest với câu trong ảnh, đổi chủ đề và tra cứu thật về mặt định tuyến, lint và build.
**Rủi ro đã biết** Mất câu hỏi nối tiếp hoặc dùng nhầm câu trả lời cũ.

1. Đã thêm 5 ca trong useAiAssistantDocs.test.tsx dùng bộ nhận diện thật. Tiếp theo xác nhận lỗi.
2. Xác nhận 5 lỗi, 38 đạt trước sửa. Đã sửa systemContext.ts và useAiAssistant.ts để dùng chung quyết định cho cache, danh mục, tệp và trạng thái. Chờ chạy lại.
3. Đã bổ sung hai ca về lãi suất kép và lệnh ls. Vitest related đạt 667/667, build thành công, đã ghi nhật ký.
