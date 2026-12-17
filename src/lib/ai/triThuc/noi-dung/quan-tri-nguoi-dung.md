---
id: quan-tri-nguoi-dung
tieuDe: Người dùng, cán bộ quản lý và quyền chức năng
moTa: Quản lý tài khoản, danh mục cán bộ và quyền mở từng chức năng
nhom: Quản trị và Cài đặt
tuKhoa: [quản trị, người dùng, cán bộ quản lý, mã cbql, mã nhân sự, module, quyền chức năng, tắt chức năng]
trang: [/admin/users, /admin/modules]
nguon: [src/components/views/AdminPeopleView.tsx, src/components/views/UserManagementView.tsx, src/components/views/AdminLoanOfficersView.tsx, src/components/views/UserModulesView.tsx, src/components/admin/ModuleAccessRows.tsx]
---

# Người dùng và Cán bộ quản lý

Trong Trung tâm điều hành, chỉ Admin vào **Quản trị → Người dùng** để quản lý tài khoản đăng nhập, mã nhân sự và vai trò.

Trên reports.felixhome.tech, Admin và SRBO vào **Nhân sự** rồi chọn **Nhân sự kinh doanh** hoặc **Nhân sự quầy** để quản lý danh mục cán bộ. Admin và SRBO sửa được vai trò công việc, chức danh và mã nhân sự kể cả khi đã liên kết tài khoản. Vai trò GDV gồm Trưởng bộ phận DVKH và Giao dịch viên kiêm quỹ. Sửa vai trò ở đây không đổi quyền đăng nhập. Nút **Xuất Excel** tải cả hai nhóm vào hai trang tính trong cùng một tệp.

# Cài đặt chức năng

Vào **Quản trị → Cài đặt chức năng**, chọn tài khoản ở đầu trang rồi sửa trong bảng bên dưới. Mở rộng từng module để bật hoặc tắt riêng một chức năng, chẳng hạn Biểu phí dịch vụ. Bấm **Lưu thay đổi** để áp dụng. Khi chuyển tài khoản với thay đổi chưa lưu, màn hình hỏi có muốn bỏ phần đang sửa hay không. Quyền của Admin và SRBO hiển thị ở chế độ chỉ xem.
