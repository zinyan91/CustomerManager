---
id: cong-cu-nghiep-vu
tieuDe: Phương án, chào lãi, COF và tra cứu
moTa: Công cụ lập phương án, chào giá, mua vốn và tra cứu nghiệp vụ
nhom: Công cụ
tuKhoa: [phương án kinh doanh, PAKD, chào lãi suất, COF, mua vốn, mã mục đích vốn, chính sách thẻ, ngân hàng câu hỏi]
trang: [/tools/business-plan, /tools/rate-quote, /tools/cost-of-funds, /reference/loan-purpose, /reference/card-policies, /reference/quiz]
nguon: [src/hooks/useBusinessPlanController.ts, src/hooks/useRateQuoteController.ts, src/hooks/useCofController.ts, src/components/views/MdsdvLookupView.tsx, src/components/views/CardPolicyLookupView.tsx, src/components/views/QuizBankView.tsx]
---

- Phương án kinh doanh dùng số liệu thực hiện và kế hoạch do người dùng nhập để tính kết quả và xuất phụ lục. Cần có đầu vào của phương án trước khi trả lời về kết quả cụ thể.
- Chào lãi suất ở `https://tracuu.felixhome.tech/rate-quote`. COF mở tại `https://tracuu.felixhome.tech/cof`. Khi hỏi số thực tế, lấy chương trình, điều kiện, kỳ hạn và thời điểm hiệu lực từ công cụ lãi suất hoặc COF tương ứng.
- Tra mã mục đích sử dụng vốn tại `https://tracuu.felixhome.tech/mdsdv`; tra chính sách và phí thẻ tại `https://tracuu.felixhome.tech/card-policies`. Khi cần mức phí hoặc mã cụ thể, dùng nguồn tra cứu tương ứng và nêu điều kiện áp dụng.
- Ngân hàng câu hỏi mở tại `https://tracuu.felixhome.tech/quiz-bank`. Nội dung câu hỏi và đáp án phải lấy từ ngân hàng hoặc câu hỏi người dùng cung cấp.
