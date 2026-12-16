# Đọc và xuất XML thuế trong CRM

Trong Báo cáo tài chính doanh nghiệp, chọn **Mở XML**. CRM đọc từng tệp UTF-8 tối đa 10 MB trên trình duyệt, không lưu hồ sơ. Nút **In / Lưu PDF** mở hộp thoại in. Chọn khổ A4 dọc, tỷ lệ mặc định và tắt đầu trang, chân trang của trình duyệt. Bản in không xác thực chữ ký số.

## Chọn mẫu

[Danh mục mẫu](../../src/lib/taxXml/registry.ts) dùng mã tờ khai, phiên bản XML, loại tờ khai và danh sách phụ lục. Phiên bản ứng dụng iTaxViewer và phiên bản XML là hai thông tin riêng. Không chọn mẫu dựa vào tên tệp, năm kê khai hay phiên bản gần nhất.

| Mã | XML | Phạm vi đã đối chiếu | Mẫu HTKK |
| --- | --- | --- | --- |
| 842 | 2.7.4 | 01/GTGT lần đầu, không phụ lục | _1_gtgt_tt80_274.xls1 |
| 842 | 2.8.3 | 01/GTGT lần đầu, không phụ lục | _1_gtgt_tt80_283.xls1 |
| 842 | 2.8.3 | 01/GTGT bổ sung, 01/KHBS và 01-1/KHBS | _1_gtgt_tt80_283.xls1 và khbs_tt80_283.xls1 |
| 892 | 2.9.4 | 03/TNDN lần đầu, phụ lục 03-1A | _3_tndn_tt80_294.xls1 |
| 684 | 2.3.2 | B01b-DNN năm, chưa kiểm toán, kèm kết quả kinh doanh, lưu chuyển tiền tệ trực tiếp và cân đối tài khoản | _33_b01b_dnn_bctc_232.xls1 |

Chưa hỗ trợ xuất hồ sơ có đại lý thuế. Khi chưa khớp mẫu hoặc thiếu chỉ tiêu bắt buộc, CRM hiện các trường XML có nội dung và ẩn nút xuất.

## Tờ khai bổ sung và quyết toán TNDN

Danh mục `DMucTKhai.xml` của iTaxViewer 2.9.3 chỉ định XSLT 2.8.3 cho cả ba phần của hồ sơ GTGT bổ sung. Với XML 03/TNDN 2.9.4, danh mục chỉ định XSLT 2.9.2 cho tờ khai chính và 2.5.2 cho phụ lục 03-1A. Mẫu Excel lấy từ HTKK 5.8.6.

- GTGT bổ sung dùng đồng Việt Nam, từ 1 đến 4 dòng điều chỉnh trong một nhóm hồ sơ. Đã đối chiếu hồ sơ có 3 và 4 dòng. Không xuất khi có nhiều nhóm lặp hoặc có thông tin phân bổ chi tiết ngoài phạm vi mẫu này.
- Quyết toán TNDN theo năm dùng mức thuế suất 20% tại C7. Mẫu in thể hiện tổng theo tiểu mục ở phần ghi chú, mẫu Excel có thêm bảng nghĩa vụ thuế.
- Cả hai bộ mẫu chưa hỗ trợ trường hợp có lý do gia hạn. Bản in trình duyệt có thể ngắt trang khác iTaxViewer.

## Bổ sung phiên bản

1. Lấy bộ cài từ [trang hỗ trợ Cục Thuế](https://dichvucong.gdt.gov.vn/tthc/homelogin/trogiup/views). Ba mẫu đầu dùng iTaxViewer 2.9.3 và HTKK 5.8.6.
2. Đối chiếu XSLT chính, phần đầu, cuối và phụ lục. Mẫu HTML trong CRM được chuyển từ các phần này với CSS của iTaxViewer. Bản 01/GTGT XML 2.7.4 dùng XSLT trong thư mục 2.5.2, bản 2.8.3 dùng thư mục 2.8.3. Kiểm tra cả nhãn địa chỉ và câu cam kết.
3. Chuyển mẫu in HTKK sang XLSX bằng Excel, giữ bố cục, kích thước và ô gộp. Đối chiếu từng đường dẫn XML với CellID2 trong cấu hình HTKK. Chỉ dùng mẫu trống, bỏ liên kết ngoài và công thức tính lại số liệu.
4. Thêm phiên bản vào danh mục, giữ bản cũ. Kiểm tra loại tờ khai, bộ phụ lục và trường bắt buộc trong forms.ts. Chỉ bật xuất sau khi đối chiếu dữ liệu và bố cục với hồ sơ cùng phiên bản.
5. Chạy kiểm thử liên quan đến registry.ts và xmlReport.ts. Mở Excel, đọc lại từng ô số và kiểm tra mã số thuế. So bản in A4 với PDF gốc theo từng phần, cả chữ ký và ngắt trang. Không đưa hồ sơ khách hàng vào Git.
