# Kiểm thử phân quyền và tốc độ SQL trên VPS ngày 21/12/2026

## Phạm vi

Hai bản sao dữ liệu mới từ Supabase Cloud được phục hồi vào PostgreSQL 17.6 tách mạng trên VPS Ubuntu 24.04.5. Chỉ lấy ID và thời điểm hết khóa từ auth.users. Đã so khớp quyền hiệu lực trên bảng, view, sequence, hàm và schema ứng dụng cho anon, authenticated và service_role. Sau khi loại quyền mặc định thừa của môi trường thử, 741 tổ hợp CRM và 294 tổ hợp FelixWeb khớp Cloud. Đây là các quyền ở cấp đối tượng, chưa bao gồm mọi quyền theo cột hay luồng ứng dụng.

Mỗi PostgreSQL có 320 MiB RAM. Khi đo, cụm đang đo được dùng tối đa 0,6 lõi, cụm còn lại 0,1 lõi. Không mở cổng, không chạy cron trên bản sao. Dùng EXPLAIN ANALYZE với TIMING OFF và dữ liệu đã tải vào bộ đệm. Thời gian là trung vị thực thi SQL trên VPS dùng chung, không bao gồm độ trễ HTTP. Mã được đối chiếu ở CRM a84da4a và FelixWeb 1166764.

## Những việc cần ưu tiên

1. CRM cần áp dụng cùng quy tắc kiểm tra quyền tín dụng và trạng thái tài khoản cho hai RPC phân loại, view gốc đã thu và bảng liên quan. Khi gọi RPC bằng ID hợp lệ trong bản sao ban đầu, ba tài khoản không có quyền tín dụng nhận lần lượt 30, 116 và 168 kết quả. Chưa có bằng chứng tài khoản thật đã sử dụng đường truy cập này. Khi giả lập khóa tài khoản nhưng vẫn truyền danh tính cũ, chủ sở hữu còn đọc và sửa được lịch. Bản thử chặn cả hai trường hợp. Xác nhận nghiệp vụ tài khoản chỉ có tiền gửi trước khi triển khai.
2. FelixWeb cần xử lý hai lần tạo cùng khóa khi bên gọi truyền phiên bản 0. Bản cũ có thể trả phiên bản 1 rồi 2, làm mất nội dung của người ghi trước. Bản thử chỉ chấp nhận một lần tạo, trả 40001 nếu nội dung khác, trả cùng phiên bản nếu nội dung giống. Với bản ghi đã có, hai lần cập nhật cùng phiên bản vẫn cho một lần thành công khi nội dung khác. Khi bên gọi truyền NULL, cơ chế ghi không kiểm phiên bản vẫn giữ nguyên. Cần kiểm tra mọi bên gọi trước khi quyết định siết thêm.
3. FelixWeb cho phép anon và authenticated gọi traffic_daily và dem_muc_catalog. Bản thử chỉ cho service_role trong ba vai trò này gọi. Cần xác nhận không có phần mềm khách nào còn phụ thuộc quyền cũ. Đã thử thu hồi TRUNCATE, TRIGGER, REFERENCES trên bảng public từ hai vai trò khách. Trước thử, quyền TRUNCATE ở cấp SQL có trên 18 và 50 bảng CRM, 25 và 26 bảng FelixWeb tương ứng. Sau thử cả hai vai trò đều về 0. Không thực thi TRUNCATE. Quyền SQL này không chứng minh có đường gọi qua HTTP.

## Kết quả CRM

| Phân loại khách hàng v2 | Trước (ms) | Sau (ms) |
|---|---:|---:|
| Quản trị viên, 250 khách | 19,785 | 8,827 |
| Chủ sở hữu, 40 khách | 13,446 | 6,323 |
| Chủ sở hữu, 1 khách | 9,864 | 10,054 |
| Lô 250 ID gồm nhiều chủ, trả 35 khách | 11,043 | 6,272 |

So sánh cùng tham số, 11 lượt sau một lượt làm nóng. Bản thử lọc báo cáo theo CIF nhìn thấy, tra cứu tập CIF tiền gửi, gom hợp đồng theo khách và tính loại sản phẩm một lần. Lô một khách không cải thiện. Không thay công thức tính dư nợ.

- Trước khi siết quyền, đối soát 144 tập kết quả phân loại của 12 tài khoản, hai chế độ đọc, gồm lô rỗng, lô vượt 250, ID trùng, NULL và ID không tồn tại. Sau khi siết quyền, tài khoản đủ quyền khớp số dòng và mã kiểm tra, tài khoản thiếu quyền nhận 0 dòng. Có 6 tổ hợp tài khoản và chế độ thay đổi theo dự kiến.
- So sánh 338 trường hợp gồm 12 tài khoản và anon, hai chế độ đọc, hai chủ hồ sơ, đọc, thêm, sửa, xóa kỳ, đổi hợp đồng, đổi chủ và gọi RPC. Không có sai lệch trong mẫu này. Mỗi phép ghi chạy trong giao dịch hoàn tác. Thử riêng tài khoản thiếu quyền và bị khóa. Các phép thử mô phỏng vai trò SQL và JWT, không kiểm chứng máy chủ Auth phát hoặc thu hồi JWT.
- Thử trưởng nhóm với hồ sơ của thành viên. Chỉ đọc được khách, hợp đồng vay và lịch khi nhóm hoạt động, còn hạn và bật chế độ nhóm. Chế độ cá nhân, thành viên hết hạn, nhóm ngừng hoặc trưởng nhóm bị khóa đều không trả hồ sơ. Cả 5 trạng thái không cho ghi lịch của người khác.
- Tạm bỏ 8 chỉ mục trùng trong giao dịch rồi hoàn tác. Dung lượng 152 KiB. Thêm 100 khách mất 3,262 và 3,338 ms, chưa có lợi ích tốc độ. Giữ các chỉ mục hiện có. Thử thêm chỉ mục cho QuizQuestions.CreatedBy và LoanContracts.CollateralId chỉ giảm từ 0,061 xuống 0,032 ms và 0,036 xuống 0,035 ms với truy vấn tồn tại. Chưa đề xuất thêm hàng loạt.

## Kết quả FelixWeb

| Ghi WindowsIsoCatalog khoảng 1 MB | Trước (ms) | Sau (ms) |
|---|---:|---:|
| Đổi thứ tự một mục | 74,755 | 57,416 |
| Ghi đủ 26 nhóm | 68,992 | 48,551 |
| Chỉ ghi JSON | 39,437 | 28,330 |

12 cặp đo xen kẽ, cùng bộ chỉ mục thử ở cả hai bên. Tránh chuyển toàn bộ JSON lớn sang JSONB chỉ để tìm khóa ghi nhật ký. Vẫn giữ cách ghi lại bảng domain và tăng phiên bản. Thời gian dao động theo hạn mức CPU. Một lượt riêng ghi 100 lượt xem tăng từ 0,479 lên 0,840 ms khi có cả hai chỉ mục đề xuất đợt trước, lượng WAL tăng từ 27.357 lên 41.277 byte. Đo lại với lượng ghi thực tế trước khi chọn chỉ mục thống kê.

- Đối soát nội dung JSON, phiên bản, dữ liệu nghiệp vụ bảng Windows và nhật ký ở 5 kịch bản. Ghi đủ tạo 53 dòng nhật ký. So thêm nội dung nhật ký khi tạo và xóa nhóm thử ở Windows, Office, Servers, Software và Creative. Không đối soát ID tự sinh và thời gian tạo.
- Đã thử phiên bản cũ cùng hoặc khác nội dung, bảng không hợp lệ, cấu trúc JSON sai, tên nhóm trùng và hai phiên ghi đồng thời. Phép thử song song có commit trên bản sao, các kiểm tra dữ liệu còn lại dùng rollback.
- Với ba vai trò SQL, đã thử 13 thao tác mỗi vai trò. Khách anon đọc được catalog và ghi lượt xem, không đọc được tài khoản, phiên, nhật ký hay gọi RPC ghi. Vai trò authenticated không đọc được app_catalogs và không ghi được page_views theo chính sách hiện tại. FelixWeb dùng phiên ứng dụng riêng. service_role đọc ghi được và vẫn gọi được hai RPC thống kê. Đã thử lại sau khi thu hẹp quyền.
- Còn cần kiểm tra tích hợp qua Felix Admin, API thật của bản staging, nhật ký khi lỗi lưu trữ, mọi bên gọi không truyền phiên bản và luồng cấp quyền khi tài khoản chuyển bộ phận. Chưa kiểm thử mọi RPC hoặc quyền ghi của tất cả bảng.

## Trạng thái sau thử

Đã xóa hai bản sao, volume thử và dữ liệu tạm. Còn 20 container như trước, verify.sh báo CRM và Felix đều OK, /login trả 200, hai timer sao lưu hoạt động. Không triển khai hoặc sửa database đang chạy. Xem thêm [đợt đo ban đầu](2026-12-21-kiem-tra-database-vps.md).

## Phụ lục SQL đối chứng

Các đoạn sau chỉ để rà soát trên bản sao sạch, chưa phải migration. Hai dự án chạy riêng. Cần kiểm tra quyền mặc định của hàm mới, phụ thuộc schema, hợp đồng API và chuẩn bị phương án hoàn tác trước khi phát hành. Không để lộ schema audit_perf qua API.

### CRM – thử chính sách theo tập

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

### CRM – phân loại v2

```sql
begin;
CREATE OR REPLACE FUNCTION public.customer_portfolio_classification_v2(customer_ids bigint[])
 RETURNS TABLE("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "HasPledge" boolean, "DebtGroup" integer, "DebtPeriod" date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH visible AS MATERIALIZED (
    SELECT base.*, ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public.customer_portfolio_classification(customer_ids) base
    JOIN public."Customers" c ON c."Id" = base."CustomerId"
  ), latest AS (
    SELECT "Rows" FROM public."DisbursementReports" ORDER BY "Period" DESC LIMIT 1
  ), active_products AS MATERIALIZED (
    SELECT ltrim(btrim(row->>'customerCode'), '0') AS cif,
      btrim(regexp_replace(upper(row->>'loanType'), '[_[:space:]]+', ' ', 'g')) AS product
    FROM latest CROSS JOIN LATERAL jsonb_array_elements("Rows") AS row
    WHERE ltrim(btrim(row->>'customerCode'), '0') in (select cif from visible where cif <> '')
    AND jsonb_typeof(row->'closingBalance') = 'number' AND (row->>'closingBalance')::numeric > 0
  ), report_products AS (
    SELECT cif, bool_or(product = 'TDCN CV CAM CO STK VND') AS pledge,
      bool_or(product <> '' AND product <> 'TDCN CV CAM CO STK VND') AS loan
    FROM active_products GROUP BY cif
  ), scoped_products AS MATERIALIZED (
    SELECT c.*, coalesce(p.pledge, false) OR EXISTS (
      SELECT 1 FROM public."PledgeLoans" l WHERE l."CustomerId" = c."CustomerId" AND NOT l."IsClosed"
    ) OR coalesce(crm.pledge, false) AS has_pledge,
      coalesce(p.loan, false) OR coalesce(crm.loan, false) AS confirmed_loan
    FROM visible c
    LEFT JOIN report_products p ON c.cif <> '' AND p.cif = c.cif
    LEFT JOIN (
      SELECT active.cid, bool_or(active.method IS NOT DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS pledge,
        bool_or(active.method IS DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS loan
      FROM (
        SELECT l."CustomerId" as cid, l."LoanMethod" AS method FROM public."LoanContracts" l
        WHERE NOT coalesce(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
        UNION ALL
        SELECT h."CustomerId", h."LoanMethod" FROM public."CreditContracts" h
        WHERE NOT coalesce(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
      ) active where active.cid in (select "CustomerId" from visible) group by active.cid
    ) crm ON crm.cid=c."CustomerId"
  )
  SELECT c."CustomerId", c.confirmed_loan OR (c."HasLoan" AND NOT c.has_pledge),
    c."HasDeposit", c.has_pledge, c."DebtGroup", c."DebtPeriod"
  FROM scoped_products c;
$function$;
commit;
```

### CRM – kiểm tra quyền, view và phân loại cơ sở

```sql
begin;
CREATE OR REPLACE FUNCTION public.customer_portfolio_classification(customer_ids bigint[])
 RETURNS TABLE("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "DebtGroup" integer, "DebtPeriod" date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH visible AS MATERIALIZED (
    SELECT c."Id", ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public."Customers" c
    WHERE (SELECT auth.uid()) IS NOT NULL AND (select app_team.account_active() and public.has_module('credit'))
      AND cardinality(customer_ids) <= 250 AND c."Id" = ANY(customer_ids)
      AND ((SELECT public.can_read_department_reports()) OR c."OwnerId" = (SELECT auth.uid()))
  ), debt_report AS (
    SELECT "Period", "Rows" FROM public."DebtGroupReports" ORDER BY "Period" DESC LIMIT 1
  ), debt AS (
    SELECT ltrim(btrim(r->>'customerCode'), '0') AS cif, d."Period",
      max(CASE
        WHEN r->>'cicGroup' ~ '^[1-5]$' THEN (r->>'cicGroup')::integer
        WHEN r->>'selfGroup' ~ '^[1-5]$' THEN (r->>'selfGroup')::integer
      END) AS debt_group,
      sum(CASE WHEN jsonb_typeof(r->'totalDebt') = 'number' THEN (r->>'totalDebt')::numeric ELSE 0 END) AS balance
    FROM debt_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    WHERE ltrim(btrim(r->>'customerCode'), '0') in (select cif from visible where cif <> '') GROUP BY 1, 2
  ), loan_report AS (
    SELECT "Period", "Rows" FROM public."LoanTrackingReports" ORDER BY "Period" DESC LIMIT 1
  ), loan_cifs AS (
    SELECT DISTINCT ltrim(btrim(r->>'customerCode'), '0') AS cif
    FROM loan_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    WHERE ltrim(btrim(r->>'customerCode'), '0') in (select cif from visible where cif <> '') AND CASE
      WHEN jsonb_typeof(r->'convertedBalance') = 'number' THEN (r->>'convertedBalance')::numeric
      WHEN jsonb_typeof(r->'balance') = 'number' THEN (r->>'balance')::numeric
      ELSE 0
    END > 0
  ), deposit_report AS (
    SELECT "CustomerCifs" FROM public."CustomerDepositReports" ORDER BY "Period" DESC LIMIT 1
  )
  SELECT c."Id"::bigint,
    COALESCE(d.balance > 0, false) OR lc.cif IS NOT NULL OR EXISTS (
      SELECT 1 FROM public."CreditContracts" h
      WHERE h."CustomerId" = c."Id" AND NOT COALESCE(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
    ) OR EXISTS (
      SELECT 1 FROM public."LoanContracts" l
      WHERE l."CustomerId" = c."Id" AND NOT COALESCE(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
    ) OR EXISTS (
      SELECT 1 FROM public."PledgeLoans" l WHERE l."CustomerId" = c."Id" AND NOT l."IsClosed"
    ),
    coalesce(c.cif in (select unnest("CustomerCifs") from deposit_report),false) OR EXISTS (
      SELECT 1 FROM public."SavingsBooks" s WHERE s."CustomerId" = c."Id" AND NOT COALESCE(s."IsClosed", false)
    ),
    d.debt_group, CASE WHEN d.debt_group IS NOT NULL THEN d."Period" END
  FROM visible c
  LEFT JOIN debt d ON c.cif <> '' AND d.cif = c.cif
  LEFT JOIN loan_cifs lc ON c.cif <> '' AND lc.cif = c.cif
  ;
$function$;
create or replace view public."ContractPaidPrincipal" as WITH paid AS MATERIALIZED (
         SELECT s."ContractId",
            sum(
                CASE
                    WHEN (COALESCE(s."ActualPaidPrincipal", (0)::numeric) > (0)::numeric) THEN (COALESCE(s."ActualPaidPrincipal", (0)::numeric) + COALESCE(s."PrepaidPrincipalAmount", (0)::numeric))
                    WHEN COALESCE(s."IsPaid", false) THEN COALESCE(s."PrincipalAmount", (0)::numeric)
                    ELSE COALESCE(s."PrepaidPrincipalAmount", (0)::numeric)
                END) AS "PaidPrincipal"
           FROM "RepaymentSchedules" s
          WHERE (NOT ( SELECT app_deposits.only_deposits() AS only_deposits))
          GROUP BY s."ContractId"
        )
 SELECT "ContractId",
    "PaidPrincipal"
   FROM paid p
  WHERE (( SELECT is_srbo() AS is_srbo) OR ((select public.is_admin()) or "ContractId" in (select audit_perf.contracts()))) and (select app_team.account_active() and public.has_module('credit'));
create policy active_credit_user on public."CardContracts" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."CardSupplementaryHolders" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."CollateralAppraisals" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."Collaterals" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."CreditContracts" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."Customers" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."DisbursementPayees" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."LoanContracts" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."MortgageContractCollaterals" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."MortgageContractCreditContracts" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."MortgageContracts" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."PostLoanControlRecords" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
create policy active_credit_user on public."RepaymentSchedules" as restrictive for all to authenticated using ((select app_team.account_active())) with check ((select app_team.account_active()));
revoke usage on schema audit_perf from authenticated;
commit;
```

### FelixWeb – hai chỉ mục thử

```sql
begin;
create index audit_newest_test on public.tbl_audit_logs(created_at desc,id desc);
create index traffic_day_test on public.page_views (((occurred_at at time zone 'Asia/Ho_Chi_Minh')::date),visitor_hash) where is_bot=false;
analyze public.page_views;
analyze public.tbl_audit_logs;
commit;
```

### FelixWeb – nhật ký và xung đột khi tạo mới

```sql
begin;
CREATE OR REPLACE FUNCTION public.ghi_thay_doi_db()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_rec     jsonb;
  v_old     jsonb;
  v_action  text;
  v_pk      text;
  v_role    text := current_user;
  v_changed text[];
BEGIN
  IF TG_TABLE_SCHEMA='public' AND TG_TABLE_NAME='app_catalogs' THEN
    v_action := CASE TG_OP WHEN 'INSERT' THEN 'CREATE' ELSE TG_OP END;
    v_pk := coalesce(CASE WHEN TG_OP='DELETE' THEN OLD.db_key ELSE NEW.db_key END,'(?)');
    IF TG_OP='UPDATE' THEN
      v_changed := nullif(array_remove(array[
        CASE WHEN NEW.db_key IS DISTINCT FROM OLD.db_key THEN 'db_key' END,
        CASE WHEN NEW.json_data IS DISTINCT FROM OLD.json_data THEN 'json_data' END,
        CASE WHEN NEW.phien_ban IS DISTINCT FROM OLD.phien_ban THEN 'phien_ban' END
      ],NULL),'{}'::text[]);
    END IF;
  ELSIF TG_TABLE_SCHEMA='public' AND TG_TABLE_NAME IN ('tbl_catalog_windows','tbl_catalog_office','tbl_catalog_servers','tbl_catalog_software','tbl_catalog_creative') AND TG_OP IN ('INSERT','DELETE') THEN
    v_action := CASE TG_OP WHEN 'INSERT' THEN 'CREATE' ELSE 'DELETE' END;
    IF TG_TABLE_NAME IN ('tbl_catalog_windows','tbl_catalog_office') THEN
      v_pk := CASE WHEN TG_OP='INSERT' THEN coalesce(NEW.category_name,NEW.id::text,'(?)') ELSE coalesce(OLD.category_name,OLD.id::text,'(?)') END;
    ELSE
      v_pk := CASE WHEN TG_OP='INSERT' THEN coalesce(NEW.catalog_key,NEW.category_name,NEW.id::text,'(?)') ELSE coalesce(OLD.catalog_key,OLD.category_name,OLD.id::text,'(?)') END;
    END IF;
  ELSE
  IF TG_OP = 'INSERT' THEN
    v_action := 'CREATE'; v_rec := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'UPDATE'; v_rec := to_jsonb(NEW); v_old := to_jsonb(OLD);
  ELSE
    v_action := 'DELETE'; v_rec := to_jsonb(OLD);
  END IF;

  -- Dinh danh hang: chon khoa dau tien co mat. KHONG BAO GIO chon cot bi mat
  -- (token/secret) -- danh sach nay chi co khoa nhan dang.
  v_pk := coalesce(
    v_rec->>'db_key', v_rec->>'catalog_key', v_rec->>'category_name',
    v_rec->>'user_name', v_rec->>'username', v_rec->>'key_string',
    v_rec->>'name', v_rec->>'id', '(?)');

  IF TG_OP = 'UPDATE' THEN
    SELECT array_agg(k) INTO v_changed
    FROM jsonb_object_keys(v_rec) AS k
    WHERE v_rec->k IS DISTINCT FROM v_old->k;
  END IF;

  END IF;
  BEGIN
    INSERT INTO public.tbl_audit_logs
      (target_service, action, target_resource, resource_name, summary,
       actor_username, actor_role, diff_data, metadata, created_at)
    VALUES
      ('supabase_db', v_action, TG_TABLE_NAME, left(v_pk, 200),
       format('%s %s (%s) boi %s', v_action, TG_TABLE_NAME, left(v_pk, 80), v_role),
       v_role, v_role, NULL,
       jsonb_build_object(
         'source', 'db-trigger',
         'role', v_role,
         'op', TG_OP,
         'changed_columns', coalesce(to_jsonb(v_changed), '[]'::jsonb)),
       now());
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NULL;
END;
$function$;
CREATE OR REPLACE FUNCTION public.ghi_catalog_atomic(p_db_key text, p_json text, p_phien_ban_cu bigint, p_bang text, p_catalog_key text, p_rows jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_moi bigint; v_hien_tai bigint; v_json_hien_tai text;
begin
  if p_db_key is null or p_db_key = '' then raise exception 'p_db_key khong duoc rong'; end if;
  if p_json is null or p_json = '' then raise exception 'p_json khong duoc rong'; end if;

  set local statement_timeout = '15s';
  set local lock_timeout = '5s';

  update public.app_catalogs
     set json_data = p_json, phien_ban = phien_ban + 1
   where db_key = p_db_key
     and (p_phien_ban_cu is null or phien_ban = p_phien_ban_cu)
  returning phien_ban into v_moi;

  if not found then
    select phien_ban, json_data into v_hien_tai, v_json_hien_tai from public.app_catalogs where db_key = p_db_key;
    if v_hien_tai is null then
      if p_phien_ban_cu is not null and p_phien_ban_cu <> 0 then
        raise exception 'Xung dot phien ban catalog %: client giu %, chua co hang nao', p_db_key, p_phien_ban_cu
          using errcode = '40001';
      end if;
      insert into public.app_catalogs (db_key, json_data, phien_ban) values (p_db_key, p_json, 1)
      on conflict (db_key) do update set json_data = excluded.json_data,
             phien_ban = public.app_catalogs.phien_ban + 1
      where p_phien_ban_cu is null
      returning phien_ban into v_moi;
      if not found then
        select phien_ban, json_data into v_hien_tai, v_json_hien_tai from public.app_catalogs where db_key=p_db_key;
        if v_json_hien_tai = p_json then return v_hien_tai; end if;
        raise exception 'Xung dot phien ban catalog %',p_db_key using errcode='40001';
      end if;
    elsif v_json_hien_tai = p_json then
      return v_hien_tai;
    else
      raise exception 'Xung dot phien ban catalog %: client giu %, hien tai %', p_db_key, p_phien_ban_cu, v_hien_tai
        using errcode = '40001';
    end if;
  end if;

  if p_bang is not null and p_bang <> '' then
    perform public.thay_the_catalog_domain(p_bang, p_catalog_key, p_rows);
  end if;

  return v_moi;
end $function$;
commit;
```

### FelixWeb – giới hạn RPC thống kê

```sql
begin;
revoke execute on function public.traffic_daily(integer),public.dem_muc_catalog() from public,anon,authenticated;
grant execute on function public.traffic_daily(integer),public.dem_muc_catalog() to service_role;
commit;
```

### Cả hai bản sao – thử thu hẹp quyền SQL

```sql
revoke truncate,trigger,references on all tables in schema public from anon,authenticated;
```
