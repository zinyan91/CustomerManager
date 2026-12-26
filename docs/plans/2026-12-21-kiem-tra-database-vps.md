# Kiểm tra CRM và FelixWeb trên Supabase Cloud và VPS ngày 21/12/2026

## Kết luận

Ưu tiên kiểm tra lại phân quyền CRM trước khi triển khai. Với FelixWeb, thử riêng hai chỉ mục cho thông báo và thống kê. Các thay đổi dưới đây chỉ chạy trên bản sao tách mạng đã xóa. Hai ứng dụng đang chạy chưa nhận các thay đổi này.

## Phạm vi và cách đo

- Đọc thống kê Cloud trong giao dịch chỉ đọc. PostgreSQL 17.6. Mốc đặt lại pg_stat_statements là 28/07/2026 với CRM và 22/08/2026 với FelixWeb. Có 4.697 và 2.351 mẫu câu lệnh, gồm 887 và 729 mẫu của authenticated, anon và service_role. Số tích lũy có thể gồm phiên bản cũ.
- Khôi phục riêng schema ứng dụng trên VPS Ubuntu 24.04.5, 2 vCPU, RAM 3.848 MiB khả dụng cho hệ điều hành, không swap. Hai PostgreSQL thử không nối mạng, không mở cổng, tắt chạy cron. CRM dùng 12 ID và trạng thái khóa theo banned_until từ auth.users. Không thử đăng nhập hoặc khôi phục toàn bộ dịch vụ Auth, Storage và tích hợp ngoài.
- CRM giới hạn 0,65 lõi khi đo, shared_buffers 64 MiB. FelixWeb giới hạn 0,55 lõi, shared_buffers 32 MiB. Tắt JIT và truy vấn song song. Đo EXPLAIN ANALYZE BUFFERS TIMING OFF, bỏ lượt đầu, lấy trung vị 5 lượt. Máy dùng chung có dao động do hạn mức CPU. Số dưới đây là thời gian thực thi SQL, không bao gồm mạng, PostgREST, trình duyệt hay tải đồng thời.
- CRM dùng một tài khoản user có dữ liệu, 30 mã hợp đồng, một hợp đồng 240 kỳ. FelixWeb dùng service_role theo mã Felix Admin. Không biết tham số gốc của từng lệnh Cloud vì thống kê đã chuẩn hóa chúng. Chỉ so sánh trước và sau trong cùng môi trường VPS.

## Số liệu Cloud

| Dạng truy vấn | Lần gọi | Trung bình (ms) |
|---|---:|---:|
| CRM lọc kỳ chưa trả theo hạn và hợp đồng | 4.453 | 78,43 |
| CRM lịch trả nợ nhiều hợp đồng, một mẫu chậm | 129 | 1.171,73 |
| CRM ContractPaidPrincipal | 2.828 | 52,97 |
| CRM customer_portfolio_classification_v2 | 1.949 | 60,78 |
| CRM hợp đồng vay kèm khách hàng | 511 | 158,43 |
| FelixWeb thông báo nhiều dịch vụ | 2.269 | 274,51 |
| FelixWeb traffic_daily | 686 | 506,29 |
| FelixWeb ghi_catalog_atomic | 430 | 672,20 |
| FelixWeb đọc app_catalogs, một mẫu | 6.374 | 39,64 |
| FelixWeb ghi page_views | 34.296 | 10,19 |

## Đo trên bản sao VPS

| Truy vấn | Dòng | Trước (ms) | Sau (ms) |
|---|---:|---:|---:|
| CRM lịch một hợp đồng cá nhân | 240 | 120,959 | 1,222 |
| Cùng hợp đồng, bật x-team-read | 240 | 380,009 | 2,370 |
| Lịch 30 hợp đồng, giới hạn 1.000 kỳ | 1.000 | 605,753 | 2,489 |
| Kỳ chưa trả đến hạn | 68 | 100,290 | 1,637 |
| Gốc đã thu theo hợp đồng | 39 | 25,815 | 8,025 |
| Khách hàng | 24 | 58,796 | 1,318 |
| Hợp đồng tín dụng | 29 | 66,259 | 1,446 |
| Hợp đồng vay kèm khách hàng | 38 | 107,726 | 3,672 |
| Tài sản bảo đảm | 26 | 17,705 | 3,343 |
| FelixWeb 21 thông báo mới nhất của bốn dịch vụ | 21 | 13,179 | 0,040 |
| Thông báo riêng supabase_db | 21 | 0,040 | 0,039 |
| Thống kê 7 ngày | 7 | 66,298 | 0,772 |
| Thống kê 30 ngày | 30 | 79,966 | 3,942 |
| Thống kê 90 ngày | 90 | 168,259 | 70,166 |

Với CRM, truy vấn 1.000 kỳ giảm từ 19.376 xuống 170 lượt truy cập khối trong bộ đệm ở lần đo cuối. Đổi riêng chính sách RLS chưa cải thiện ổn định view gốc đã thu. Chỉ sau khi thay điều kiện quyền trong view thì số lượt đọc bộ đệm giảm từ 1.182 xuống 181. Giữ nguyên biểu thức tính tiền và CTE MATERIALIZED.

Với FelixWeb, 34.295 lượt xem và 18.129 dòng nhật ký trong bản sao. Chỉ mục thông báo dùng 736 KiB, chỉ mục thống kê dùng 1.000 KiB. Riêng cửa sổ 90 ngày tăng từ 542 lên 9.778 lượt đọc bộ đệm dù trung vị giảm. Đo lại khi dữ liệu lớn hơn và so chi phí ghi page_views trước khi triển khai. Không có lợi ích đáng kể cho bộ lọc một dịch vụ.

## Đối soát và việc còn mở

- CRM khớp số dòng và mã kiểm tra toàn bộ nội dung ở 12 tài khoản × 2 chế độ đọc × 6 bảng hoặc view. Đối chiếu thêm 24 trường hợp UPDATE giữ nguyên DueDate trên 6 kỳ đại diện rồi rollback, 10 trường hợp không sửa được dòng nào. Chưa kiểm chứng INSERT, DELETE, chuyển chủ, thay đổi vai trò, tài khoản bị khóa mới hay thành viên nhóm vừa hết hạn. Cần kiểm tra kỹ quyền gọi trực tiếp các hàm SECURITY DEFINER, tránh để hàm trả tập ID lộ qua API hoặc vượt giới hạn module. Không đưa schema thử vào danh sách API.
- FelixWeb khớp mã kiểm tra nội dung cả 5 truy vấn. Chưa thử ghi_catalog_atomic, thanh toán, tải tệp hay đo tải toàn website trong lần này. Ưu tiên ghi_catalog_atomic và customer_portfolio_classification_v2 ở lượt sau. Không suy luận CPU hoặc số khách đồng thời từ phép đo SQL này.
- CRM có 81 bảng public và 3 bảng ứng dụng khác, 207 chỉ mục, 119 hàm, 39 trigger public, 277 chính sách public. FelixWeb có 52 bảng public, 96 chỉ mục, 18 hàm, 13 trigger và 3 chính sách public. Mọi bảng ứng dụng đã bật RLS. Cần rà quyền thực tế theo từng vai trò. Có 13 hàm SECURITY DEFINER public của CRM và 4 của FelixWeb cho phép anon gọi theo ACL, cần đối chiếu quyền USAGE schema và điều kiện bên trong. Số liệu này chưa chứng minh lộ dữ liệu.
- Không thấy chỉ mục mất hiệu lực. Có 19 chỉ mục không duy nhất của CRM và 5 của FelixWeb chưa ghi nhận lượt quét. CRM có 6 nhóm cùng khóa trên Customers.CifKh, CreditContracts.CustomerId, LoanContracts.CustomerId, LoanContracts.CreditContractId, Collaterals.CustomerId và Collaterals.AssetCode. Xác minh ràng buộc UNIQUE trước khi cân nhắc bỏ chỉ mục phụ. FelixWeb không có nhóm trùng theo phép kiểm này. Không xóa chỉ mục.
- 42 khóa ngoại public CRM và 7 của FelixWeb chưa có chỉ mục đầy đủ ở đầu khóa. Ưu tiên kiểm tra kế hoạch khi xóa hoặc cập nhật bảng cha của QuizQuestions.CreatedBy và LoanContracts.CollateralId. Các bảng con FelixWeb chỉ có tối đa 21 dòng theo ước lượng khi phân tích. Chưa cần thêm hàng loạt. Có 3 bảng sao lưu CRM và 8 của FelixWeb không có khóa chính.
- CRM có 1.673 phiên bản dòng chết ước tính trên RepaymentSchedules, FelixWeb có 446 trên tbl_product_keys. Theo dõi autovacuum, không chạy bảo trì khóa bảng. CRM có một lịch cron, 7 lần thành công trong 7 ngày. Hai bảng Realtime là OfficeDocumentOps và report_messages. FelixWeb không thấy publication supabase_realtime có bảng hay schema cron.
- Kiểm tra sau dọn dẹp đạt crm OK, felix OK, /login HTTP 200, hai timer đang hoạt động. Không triển khai, không đổi DNS. Không thực thi từng RPC, trigger hay từng truy vấn đã thu thập.

## SQL thử nghiệm trên bản sao

Không chạy trực tiếp trên production. Đây là mã đối chứng cho bản sao sạch. Khi triển khai cần tách migration, rà quyền và lập phương án hoàn tác. Không sao chép nguyên quyền mặc định của PostgreSQL thử sang Cloud.

### CRM

```sql
begin;
create schema audit_perf;
revoke all on schema audit_perf from public;
grant usage on schema audit_perf to authenticated;
create function audit_perf.mine() returns setof bigint language sql stable security definer set search_path='' as $$
select "Id" from public."Customers" where "OwnerId"=(select auth.uid())
$$;
create function audit_perf.contracts() returns setof bigint language sql stable security definer set search_path='' as $$
select "Id" from public."LoanContracts" where "CustomerId" in (select audit_perf.mine())
$$;
create function audit_perf.team() returns setof bigint language sql stable security definer set search_path='' as $$
select c."Id" from public."Customers" c
join public."TeamMemberships" m on m."UserId"=c."OwnerId"
join public."Teams" t on t."Id"=m."TeamId"
join public."TeamMemberships" l on l."TeamId"=t."Id"
where (select coalesce((nullif(current_setting('request.headers',true),'')::jsonb->>'x-team-read')='1',false) and app_team.account_active() and public.has_module('credit'))
and t."IsActive" and l."UserId"=(select auth.uid()) and l."TeamRole"='leader'
and l."EffectiveFrom"<=statement_timestamp() and (l."EffectiveTo" is null or l."EffectiveTo">statement_timestamp())
and m."EffectiveFrom"<=statement_timestamp() and (m."EffectiveTo" is null or m."EffectiveTo">statement_timestamp())
$$;
revoke all on all functions in schema audit_perf from public,anon;
grant execute on all functions in schema audit_perf to authenticated;
alter policy customers_select on public."Customers" using ((select public.is_admin()) or "OwnerId"=(select auth.uid()));
alter policy team_read on public."Customers" using ("Id" in (select audit_perf.team()));
alter policy loancontracts_all on public."LoanContracts" using ((select public.is_admin()) or "CustomerId" in (select audit_perf.mine()));
alter policy credit_contracts_all on public."CreditContracts" using ((select public.is_admin()) or "CustomerId" in (select audit_perf.mine()));
alter policy collaterals_all on public."Collaterals" using ((select public.is_admin()) or "CustomerId" in (select audit_perf.mine()));
alter policy team_read on public."LoanContracts" using ("CustomerId" in (select audit_perf.team()));
alter policy team_read on public."CreditContracts" using ("CustomerId" in (select audit_perf.team()));
alter policy team_read on public."Collaterals" using ("CustomerId" in (select audit_perf.team()));
alter policy repayment_all on public."RepaymentSchedules" using ((select public.is_admin()) or "ContractId" in (select audit_perf.contracts()));
alter policy team_read on public."RepaymentSchedules" using (
(select coalesce((nullif(current_setting('request.headers',true),'')::jsonb->>'x-team-read')='1',false))
and "ContractId" in (select "Id" from public."LoanContracts" where "CustomerId" in (select audit_perf.team())));
commit;
```

Với view ContractPaidPrincipal, lấy định nghĩa từ pg_get_viewdef rồi thay riêng biểu thức sau bằng điều kiện kiểm tra theo tập. Kiểm tra có đúng một chỗ khớp trước khi thay.

```sql
-- Biểu thức gốc
can_access_contract(("ContractId")::bigint)
-- Biểu thức thử
((select public.is_admin()) OR "ContractId" in (select audit_perf.contracts()))
```

### FelixWeb

```sql
begin;
create index audit_newest_test on public.tbl_audit_logs(created_at desc,id desc);
create index traffic_day_test on public.page_views (((occurred_at at time zone 'Asia/Ho_Chi_Minh')::date),visitor_hash) where is_bot=false;
analyze public.page_views;
analyze public.tbl_audit_logs;
commit;
```
