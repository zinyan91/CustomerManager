---
id: quan-tri-va-chuyen-giao
tieuDe: Quản trị và chuyển giao hồ sơ
moTa: Phân hệ quản trị và quy trình bàn giao khách hàng
nhom: Hệ thống
tuKhoa: [quản trị, chuyển giao, bàn giao khách hàng, người nhận, nhật ký chuyển giao]
trang: [/admin, /admin/transfer]
nguon: [src/App.tsx, src/lib/adminNav.ts, src/hooks/useCustomerTransfer.ts, src/components/views/CustomerTransferView.tsx]
---

- Quản trị `/admin` tập trung người dùng, đội nhóm, KPI, quyền module, kho lưu trữ và cấu hình AI. Các mục hiển thị theo quyền.
- Chuyển giao `/admin/transfer` chọn người chuyển, người nhận và hồ sơ khách hàng. Dùng bước xem trước để kiểm tra số hồ sơ trước khi xác nhận. Nhật ký ghi kết quả sau chuyển giao. Khi người dùng hỏi một lần chuyển cụ thể, cần dữ liệu nhật ký của lần đó.
