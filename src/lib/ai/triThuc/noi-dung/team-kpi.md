---
id: team-kpi
tieuDe: Quản trị team và KPI
moTa: Quản trị team, báo cáo KPI và tiến độ hồ sơ
nhom: Quản trị
tuKhoa: [team, nhóm kinh doanh, leader, thành viên, chỉ tiêu, kpi, rbo, srbo, phân bổ, nhập excel]
trang: [/admin/teams]
nguon: [src/components/views/AdminTeamsView.tsx, src/components/views/AdminKpiDataView.tsx, src/components/views/TeamKpiView.tsx, src/components/team/TeamKpiDashboard.tsx, src/components/team/KpiTargetsWorkspace.tsx, src/lib/permissions.ts, src/lib/kpiImport.ts, src/lib/kpiReport.ts]
---
# Team và KPI

## Quản trị team
Chỉ Master Admin được tạo team, gán hoặc chuyển thành viên và bổ nhiệm Leader trong Quản trị → Team. Vai trò team không đổi quyền hệ thống.

Mỗi người chỉ có một team tại một thời điểm. Thay Leader giữ lịch sử; chuyển Leader sang team khác phải bổ nhiệm người thay trước.

## Team & KPI
Admin và SRBO xem 7 chỉ tiêu, tiến độ, xu hướng tháng và lũy kế tại https://reports.felixhome.tech/team-kpi.

Admin và SRBO quản lý kỳ, giao chỉ tiêu và nhập dữ liệu mọi team tại Dữ liệu KPI trên reports.felixhome.tech.

Máy chủ cho phép Leader phân bổ nhưng trang báo cáo không có biểu mẫu nhập. Hệ thống từ chối phiên bản cũ hoặc phân bổ vượt ngân sách.

## Báo cáo tiến độ
Báo cáo tiến độ tại https://reports.felixhome.tech/loan-progress dành cho Admin và SRBO. Với khách mới, nhập tên, hiện hữu chọn KH của mình. Nhập Số tiền, Thẻ (số lượng), Phí, Bảo hiểm (tiền VND); loại hồ sơ, ngắn/dài hạn và 11 tiến độ từ nhận hồ sơ đến giải ngân. STT tự động; không tạo CIF.

Quyền nhập và sửa phụ thuộc vào vai trò Admin hoặc Leader của team. Nhân sự lấy theo Team; đổi Team xóa lựa chọn cũ. Dòng cũ cần chọn thêm dữ liệu còn thiếu. Team & KPI tổng hợp TeamId/tháng, hiện tên nhân sự; tab nhập ẩn cột Team/nhân sự. Không cộng vào KPI tăng ròng. Giữ lịch sử và chặn ghi đè phiên bản cũ.

## Nguồn kết quả
Mẫu Excel trong Dữ liệu KPI có sẵn tài khoản, mã chỉ tiêu và loại dữ liệu. Không nhập CIF. Nhập vào sheet KPI các ô giá trị số; không dùng công thức. Loại month cho phát sinh tháng, snapshot cho quy mô dư nợ; không nhập lũy kế năm thành số tháng.

Xem trước báo lỗi và chênh lệch. Bản thay thế giữ revision trước; nhập lại không cộng thêm. Phí dịch vụ khớp bảy thành phần, giữ dấu hoàn/hủy.

## Cách đọc báo cáo
Thiếu số liệu hiển thị —, khác số 0. Tăng ròng có thể âm. Lũy kế phát sinh cộng các tháng đủ dữ liệu; quy mô dư nợ lấy cuối kỳ. Chưa có chính sách quy đổi điểm RBO/SRBO thì không tính điểm hoặc thưởng.

Chốt kỳ cần dữ liệu đến cuối tháng và đủ chỉ tiêu, số thực hiện từng thành viên. Mở lại kỳ cần lý do; snapshot cũ được giữ. Người có lịch sử team/KPI nên khóa đăng nhập thay cho xóa tài khoản.

## Đối soát Nguyễn Ảnh Thủ
Felix so sánh Số liệu và Điểm theo họ tên, chỉ tiêu và tháng. Mặc định dùng ba kỳ đã lưu gần nhất.
