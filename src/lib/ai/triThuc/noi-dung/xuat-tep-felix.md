---
id: xuat-tep-felix
tieuDe: In và xuất tệp với Felix
moTa: Tải Excel, PDF, ảnh lãi suất và in biểu mẫu
nhom: Báo cáo và Theo dõi
tuKhoa: [in, xuất excel, tải ảnh, lưu pdf, xuất word, vof, in xml]
trang: [/tools/xml-viewer]
nguon: [src/components/XmlViewer.tsx, src/lib/ai/tools/xuatTepFelix.ts, src/lib/ai/exports/availableExports.ts]
---
# In và xuất tệp với Felix

Khi người dùng yêu cầu tệp, gọi xuatTepFelix theo quyền truy cập. Với báo cáo đã lưu, chọn đúng nguồn và kỳ. Khi cần bảng so sánh, lấy số liệu từ công cụ phân tích trước khi tạo bảng. Với ảnh lãi suất huy động kèm VOF, bật kemVof.

Với biểu mẫu riêng, chọn dang-mo để tìm thao tác trên trang hiện tại. Ví dụ, sau khi mở XML và xem được nội dung, người dùng có thể chọn In / Lưu PDF hoặc Xuất Excel. Nếu chưa có nút phù hợp, nói rõ cần mở biểu mẫu nào.

Người dùng tải tệp trong phiên trò chuyện hoặc chọn in rồi xác nhận trong hộp thoại của trình duyệt. Chỉ báo đã tạo tệp khi công cụ trả về thành công.
