---
id: dieu-huong-crm
tieuDe: Điều hướng và cài đặt CRM
moTa: Tổng quan, trung tâm công cụ và định dạng hiển thị
nhom: Hệ thống
tuKhoa: [tổng quan, dashboard, trung tâm công cụ, cài đặt, đổi giao diện, định dạng ngày, định dạng số]
trang: [/dashboard, /hub, /settings]
nguon: [src/App.tsx, src/lib/navigation.ts, src/lib/modules.ts, src/components/views/SettingsView.tsx]
---

- Tổng quan mở tại `/dashboard`. Dự báo KPI là mục riêng trên thanh bên CRM tại /kpi-forecast. Chỉ Admin và SRBO dùng Trung tâm điều hành tại https://reports.felixhome.tech. Nội dung đang hiện trên màn hình có thể phụ thuộc phạm vi hồ sơ và quyền tài khoản.
- Các công cụ có đường vào riêng. `/hub` là đường điều hướng cũ. Dùng đường dẫn theo danh mục hiện hành và chỉ giới thiệu phân hệ trong phạm vi tài khoản.
- Cài đặt `/settings` quản lý giao diện sáng/tối, phông chữ và định dạng hiển thị ngày, giờ, số và phần trăm. Thay đổi định dạng hiển thị không thay đổi số liệu nguồn.
