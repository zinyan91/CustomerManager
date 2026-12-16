---
id: thuong-mai-va-in-an
tieuDe: Kho hàng, mua sắm và bảng kê
moTa: Các công cụ hàng hóa, mua sắm, thu mua và bán lẻ
nhom: Công cụ
tuKhoa: [tồn kho, hàng hóa, danh sách mua sắm, bảng kê thu mua, hóa đơn bán lẻ]
trang: [/tools/inventory, /tools/shopping-checklist, /tools/purchase-statement, /tools/retail-invoice]
nguon: [src/components/views/InventoryView.tsx, src/components/views/ShoppingChecklistView.tsx, src/components/views/PurchaseStatementView.tsx, src/components/views/RetailInvoiceView.tsx]
---

- Kho hàng `/tools/inventory` làm việc với dữ liệu hàng hóa. Dùng `docDanhMucCrm` với `phanHe=inventory` để đọc hàng đã lưu. Tồn cuối bằng tồn đầu cộng nhập trừ xuất.
- Để nhập hàng loạt từ Excel, đính kèm tệp và chọn **Cập nhật hàng tồn kho**. Kiểm tra nhóm hàng, số dòng thêm mới, cập nhật và không đổi, rồi xác nhận lưu một lần cho cả lô. Ô trống giữ nguyên dữ liệu cũ. Số 0 thay thế giá trị cũ.
- Khi người dùng yêu cầu thêm hoặc ghi đè từng mặt hàng từ tin nhắn, đối chiếu nhóm và mã hàng hoặc tên hàng. Dùng `deXuatCapNhatDuLieu` với `loaiDuLieu=hang-ton-kho` để lập thẻ cho từng mặt hàng. Chỉ lưu khi người dùng bấm **Xác nhận lưu**. Không xóa những hàng thiếu trong tệp.
- Danh sách mua sắm ở `/hub/shopping`, bảng kê thu mua ở `/hub/statement`, hóa đơn bán lẻ ở `/hub/invoice`. Đây là các biểu riêng. Khi hỏi một biểu đang nhập, cần dữ liệu người dùng cung cấp hoặc ngữ cảnh màn hình đã được cấp. Khi chưa có dữ liệu, hỏi người dùng gửi bảng hoặc tệp cần đọc.
