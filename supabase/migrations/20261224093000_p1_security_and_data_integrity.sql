BEGIN;

SET LOCAL lock_timeout = '5s';

-- =====================================================================
-- H1: RPC nguyên tử tất toán trước hạn KUNN
-- =====================================================================
CREATE OR REPLACE FUNCTION public.apply_early_settlement(
  p_contract_id bigint,
  p_settled_date date,
  p_settled_row jsonb DEFAULT NULL,
  p_delete_schedule_ids bigint[] DEFAULT '{}'::bigint[]
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_contract public."LoanContracts"%ROWTYPE;
  v_delete_ids bigint[] := COALESCE(p_delete_schedule_ids, '{}'::bigint[]);
  v_row_id bigint;
  v_row jsonb;
  v_fields text;
  v_vals text;
  v_updates text;
  v_expected_delete integer;
  v_deleted integer;
BEGIN
  IF p_contract_id IS NULL OR p_settled_date IS NULL THEN
    RAISE EXCEPTION 'Thiếu thông tin khế ước hoặc ngày tất toán.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_contract
  FROM public."LoanContracts"
  WHERE "Id" = p_contract_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy khế ước hoặc bạn không có quyền truy cập.' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(v_contract."IsSettled", false) THEN
    RAISE EXCEPTION 'Khoản vay này đã ở trạng thái tất toán.' USING ERRCODE = '22023';
  END IF;

  PERFORM 1
  FROM public."RepaymentSchedules"
  WHERE "ContractId" = p_contract_id
  ORDER BY "Id"
  FOR UPDATE;

  IF cardinality(v_delete_ids) > 0 THEN
    IF EXISTS (
      SELECT 1
      FROM unnest(v_delete_ids) AS target_id
      WHERE NOT EXISTS (
        SELECT 1
        FROM public."RepaymentSchedules" s
        WHERE s."Id" = target_id
          AND s."ContractId" = p_contract_id
      )
    ) THEN
      RAISE EXCEPTION 'Có kỳ trả nợ cần xóa không tồn tại hoặc không thuộc khế ước.' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public."RepaymentSchedules" s
      WHERE s."ContractId" = p_contract_id
        AND s."Id" = ANY(v_delete_ids)
        AND (
          COALESCE(s."IsPaid", false)
          OR COALESCE(s."ActualPaidPrincipal", 0) > 0
          OR COALESCE(s."PrepaidPrincipalAmount", 0) > 0
          OR COALESCE(s."ActualPaidInterest", 0) > 0
          OR COALESCE(s."ActualPaidAmount", 0) > 0
        )
    ) THEN
      RAISE EXCEPTION 'Không thể xóa kỳ trả nợ đã phát sinh thanh toán.' USING ERRCODE = '22023';
    END IF;

    SELECT count(DISTINCT id)::integer INTO v_expected_delete
    FROM unnest(v_delete_ids) AS id;

    DELETE FROM public."RepaymentSchedules" s
    WHERE s."ContractId" = p_contract_id
      AND s."Id" = ANY(v_delete_ids);

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    IF v_deleted <> v_expected_delete THEN
      RAISE EXCEPTION 'Không có quyền xóa kỳ trả nợ tương lai.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_settled_row IS NOT NULL THEN
    IF jsonb_typeof(p_settled_row) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Dữ liệu kỳ tất toán không đúng định dạng.' USING ERRCODE = '22023';
    END IF;

    v_row_id := NULLIF(p_settled_row->>'Id', '')::bigint;
    v_row := (p_settled_row - 'Id' - 'PaidRecordedAt') || jsonb_build_object('ContractId', p_contract_id);

    SELECT string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum),
           string_agg(format('v.%I', a.attname), ', ' ORDER BY a.attnum),
           string_agg(format('%I = v.%I', a.attname, a.attname), ', ' ORDER BY a.attnum)
      INTO v_fields, v_vals, v_updates
      FROM pg_catalog.pg_attribute a
     WHERE a.attrelid = 'public."RepaymentSchedules"'::regclass
       AND a.attnum > 0
       AND NOT a.attisdropped
       AND a.attgenerated = ''
       AND a.attidentity = ''
       AND a.attname NOT IN ('Id', 'PaidRecordedAt')
       AND v_row ? a.attname::text;

    IF v_fields IS NULL THEN
      RAISE EXCEPTION 'Dữ liệu kỳ tất toán không có cột hợp lệ.' USING ERRCODE = '22023';
    END IF;

    IF v_row_id IS NOT NULL AND v_row_id > 0 THEN
      EXECUTE format(
        'UPDATE public."RepaymentSchedules" s SET %s FROM jsonb_populate_record(NULL::public."RepaymentSchedules", $1) v WHERE s."Id" = $2 AND s."ContractId" = $3',
        v_updates
      ) USING v_row, v_row_id, p_contract_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy kỳ tất toán hoặc không có quyền cập nhật.' USING ERRCODE = '42501';
      END IF;
    ELSE
      EXECUTE format(
        'INSERT INTO public."RepaymentSchedules" (%s) SELECT %s FROM jsonb_populate_record(NULL::public."RepaymentSchedules", $1) v',
        v_fields, v_vals
      ) USING v_row;
    END IF;
  END IF;

  UPDATE public."LoanContracts"
  SET "CurrentBalance" = 0,
      "IsSettled" = true,
      "SettledDate" = p_settled_date,
      "DebtGroup" = 1
  WHERE "Id" = p_contract_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không thể cập nhật trạng thái tất toán cho khế ước.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_early_settlement(bigint, date, jsonb, bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_early_settlement(bigint, date, jsonb, bigint[]) TO authenticated;

-- =====================================================================
-- H2: Đồng bộ View ContractPaidPrincipal với paidPrincipalOf (loanMath.ts)
-- =====================================================================
CREATE OR REPLACE VIEW public."ContractPaidPrincipal"
WITH (security_invoker = off) AS
WITH paid AS MATERIALIZED (
  SELECT s."ContractId", SUM(
    CASE
      WHEN COALESCE(s."ActualPaidPrincipal", 0) > 0
        THEN COALESCE(s."ActualPaidPrincipal", 0) + COALESCE(s."PrepaidPrincipalAmount", 0)
      WHEN COALESCE(s."IsPaid", false) AND COALESCE(s."ActualPaidInterest", 0) = 0
        THEN COALESCE(s."PrincipalAmount", 0)
      ELSE COALESCE(s."PrepaidPrincipalAmount", 0)
    END
  )::numeric AS "PaidPrincipal"
  FROM public."RepaymentSchedules" s
  WHERE (SELECT public.has_module('credit'))
    AND NOT (SELECT app_deposits.only_deposits())
  GROUP BY s."ContractId"
)
SELECT p."ContractId", p."PaidPrincipal" FROM paid p
WHERE (SELECT public.has_module('credit'))
  AND NOT (SELECT app_deposits.only_deposits())
  AND ((SELECT public.is_srbo()) OR public.can_access_contract(p."ContractId"));

REVOKE ALL ON public."ContractPaidPrincipal" FROM PUBLIC, anon;
GRANT SELECT ON public."ContractPaidPrincipal" TO authenticated, service_role;

-- =====================================================================
-- M3: Khóa giả mạo SettledAt / ClosedAt / PaidRecordedAt & CurrentBalance
-- =====================================================================
CREATE OR REPLACE FUNCTION public.stamp_loan_settled() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW."IsSettled" IS TRUE AND (TG_OP = 'INSERT' OR OLD."IsSettled" IS DISTINCT FROM TRUE) THEN
    NEW."CurrentBalance" := 0;
    NEW."SettledAt" := now();
    NEW."SettledDate" := coalesce(NEW."SettledDate", (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
  ELSIF NEW."IsSettled" IS NOT TRUE AND TG_OP = 'UPDATE' AND OLD."IsSettled" IS TRUE THEN
    NEW."SettledAt" := NULL;
    NEW."SettledDate" := NULL;
  ELSIF NEW."IsSettled" IS TRUE THEN
    NEW."CurrentBalance" := 0;
    NEW."SettledAt" := OLD."SettledAt";
  ELSE
    NEW."SettledAt" := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD."SettledAt" END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.stamp_credit_contract_closed() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW."IsClosed" IS TRUE AND (TG_OP = 'INSERT' OR OLD."IsClosed" IS DISTINCT FROM TRUE) THEN
    NEW."ClosedAt" := now();
    NEW."ClosedDate" := coalesce(NEW."ClosedDate", (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
  ELSIF NEW."IsClosed" IS NOT TRUE AND TG_OP = 'UPDATE' AND OLD."IsClosed" IS TRUE THEN
    NEW."ClosedAt" := NULL;
    NEW."ClosedDate" := NULL;
  ELSE
    NEW."ClosedAt" := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD."ClosedAt" END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.stamp_schedule_paid() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW."IsPaid" IS TRUE AND (TG_OP = 'INSERT' OR OLD."IsPaid" IS DISTINCT FROM TRUE) THEN
    NEW."PaidRecordedAt" := now();
  ELSIF NEW."IsPaid" IS NOT TRUE THEN
    NEW."PaidRecordedAt" := NULL;
  ELSE
    NEW."PaidRecordedAt" := OLD."PaidRecordedAt";
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.stamp_loan_settled(), public.stamp_credit_contract_closed(), public.stamp_schedule_paid() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_stamp_loan_settled ON public."LoanContracts";
CREATE TRIGGER trg_stamp_loan_settled BEFORE INSERT OR UPDATE ON public."LoanContracts"
  FOR EACH ROW EXECUTE FUNCTION public.stamp_loan_settled();

DROP TRIGGER IF EXISTS trg_stamp_credit_contract_closed ON public."CreditContracts";
CREATE TRIGGER trg_stamp_credit_contract_closed BEFORE INSERT OR UPDATE ON public."CreditContracts"
  FOR EACH ROW EXECUTE FUNCTION public.stamp_credit_contract_closed();

DROP TRIGGER IF EXISTS trg_stamp_schedule_paid ON public."RepaymentSchedules";
CREATE TRIGGER trg_stamp_schedule_paid BEFORE INSERT OR UPDATE ON public."RepaymentSchedules"
  FOR EACH ROW EXECUTE FUNCTION public.stamp_schedule_paid();

-- =====================================================================
-- M4: Rate-limit username-login theo (username, 5m) và (client_ip, 5m)
-- =====================================================================
ALTER TABLE app_auth.login_attempts
  ADD COLUMN IF NOT EXISTS client_ip text;

DROP FUNCTION IF EXISTS public.consume_username_login_attempt(text);

CREATE OR REPLACE FUNCTION public.consume_username_login_attempt(
  p_username text,
  p_client_ip text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  attempt_time timestamptz := statement_timestamp();
  v_ip text := NULLIF(btrim(COALESCE(p_client_ip, '')), '');
  v_user_key text := 'u:' || md5(lower(btrim(COALESCE(p_username, ''))));
  ip_used integer;
  user_used integer;
BEGIN
  DELETE FROM app_auth.login_attempts
  WHERE window_start < attempt_time - interval '1 day';

  IF v_ip IS NOT NULL THEN
    INSERT INTO app_auth.login_attempts AS a (key, client_ip, window_start, attempts)
    VALUES ('ip:' || md5(v_ip), v_ip, attempt_time, 1)
    ON CONFLICT (key) DO UPDATE SET
      client_ip = EXCLUDED.client_ip,
      window_start = CASE WHEN a.window_start <= attempt_time - interval '5 minutes' THEN attempt_time ELSE a.window_start END,
      attempts = CASE WHEN a.window_start <= attempt_time - interval '5 minutes' THEN 1 ELSE a.attempts + 1 END
    RETURNING attempts INTO ip_used;

    IF ip_used > 30 THEN
      RETURN false;
    END IF;
  END IF;

  INSERT INTO app_auth.login_attempts AS a (key, client_ip, window_start, attempts)
  VALUES (v_user_key, v_ip, attempt_time, 1)
  ON CONFLICT (key) DO UPDATE SET
    client_ip = EXCLUDED.client_ip,
    window_start = CASE WHEN a.window_start <= attempt_time - interval '5 minutes' THEN attempt_time ELSE a.window_start END,
    attempts = CASE WHEN a.window_start <= attempt_time - interval '5 minutes' THEN 1 ELSE a.attempts + 1 END
  RETURNING attempts INTO user_used;

  RETURN user_used <= 10;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_username_login_attempt(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_username_login_attempt(text, text) TO service_role;

-- =====================================================================
-- M5: Thu hồi EXECUTE khỏi PUBLIC, anon trên các hàm helper public.*
-- =====================================================================
CREATE OR REPLACE FUNCTION public.user_is_master_admin(uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT ((SELECT public.is_admin()) OR (SELECT auth.uid()) = uid) AND EXISTS (
    SELECT 1 FROM public."UserRoles"
    WHERE "UserId" = uid AND "Role" = 'master_admin'
  );
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.user_is_master_admin(uuid)',
    'public.is_admin()',
    'public.is_master_admin()',
    'public.is_srbo()',
    'public.can_access_customer(bigint)',
    'public.can_access_contract(bigint)',
    'public.can_access_collateral(integer)',
    'public.can_access_card_contract(bigint)',
    'public.can_access_pledge_loan(bigint)',
    'public.has_module(text)',
    'public.can_read_department_reports()',
    'public.can_use_report_center()',
    'public.can_edit_business_result()',
    'public.can_use_workspace_feature(text)',
    'public.seed_quiz_bank(jsonb)',
    'public.import_quiz_questions(jsonb)',
    'public.clone_rate_program(integer,text,text,date,date,date)'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
    END IF;
  END LOOP;

  FOREACH fn IN ARRAY ARRAY[
    'public.guard_last_master_admin()',
    'public.business_result_stamp()',
    'public.blog_posts_stamp()',
    'public.loan_officers_stamp()',
    'public.sync_collateral_latest_appraisal()',
    'public.fn_chan_qua_hai_the_phu()',
    'public.fn_kiem_tra_cau_hoi()',
    'public.mortgage_link_same_customer()',
    'public.mortgage_block_owner_change()',
    'public.mortgage_block_delete_unreleased()',
    'public.rate_program_guard()',
    'public.rate_program_child_guard()'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    END IF;
  END LOOP;
END $$;

-- =====================================================================
-- M6: trg_guard_last_master_admin loại master_admin đang bị ban
-- =====================================================================
CREATE OR REPLACE FUNCTION public.guard_last_master_admin()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF OLD."Role" = 'master_admin'
     AND (TG_OP = 'DELETE' OR NEW."Role" <> 'master_admin') THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('customer-manager:master-admin-guard', 0));
    IF NOT EXISTS (
      SELECT 1
      FROM public."UserRoles" r
      JOIN auth.users u ON u.id = r."UserId"
      WHERE r."Role" = 'master_admin'
        AND r."UserId" <> OLD."UserId"
        AND (u.banned_until IS NULL OR u.banned_until <= now())
    ) THEN
      RAISE EXCEPTION 'Không thể hạ quyền hoặc xóa Master Admin cuối cùng đang hoạt động.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_last_master_admin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_last_master_admin ON public."UserRoles";
CREATE TRIGGER trg_guard_last_master_admin
  BEFORE UPDATE OR DELETE ON public."UserRoles"
  FOR EACH ROW EXECUTE FUNCTION public.guard_last_master_admin();

-- =====================================================================
-- M7: AiAnswerCache, BlogPosts và nhóm bảng Inventory/Statement/Template
-- =====================================================================
CREATE OR REPLACE FUNCTION public.ai_answer_cache_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW."CreatedBy" := auth.uid();
    END IF;
    NEW."CreatedAt" := now();
  ELSE
    NEW."CreatedBy" := OLD."CreatedBy";
    NEW."CreatedAt" := OLD."CreatedAt";
  END IF;
  NEW."UpdatedAt" := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.ai_answer_cache_stamp() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_ai_answer_cache_stamp ON public."AiAnswerCache";
CREATE TRIGGER trg_ai_answer_cache_stamp
  BEFORE INSERT OR UPDATE ON public."AiAnswerCache"
  FOR EACH ROW EXECUTE FUNCTION public.ai_answer_cache_stamp();

DROP POLICY IF EXISTS "aianswer_update" ON public."AiAnswerCache";
CREATE POLICY "aianswer_update" ON public."AiAnswerCache"
  FOR UPDATE TO authenticated
  USING ("CreatedBy" = (SELECT auth.uid()) OR (SELECT public.is_admin()))
  WITH CHECK ("CreatedBy" = (SELECT auth.uid()) OR (SELECT public.is_admin()));

CREATE OR REPLACE FUNCTION public.blog_posts_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_author_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW."AuthorId" := auth.uid();
      NEW."CreatedAt" := now();
      IF NOT public.is_admin() THEN
        IF COALESCE(NEW."IsPinned", false) THEN
          RAISE EXCEPTION 'Chỉ Admin được ghim bài viết.' USING ERRCODE = '42501';
        END IF;
        NEW."IsPinned" := false;
        SELECT NULLIF(btrim(r."FullName"), '')
          INTO v_author_name
          FROM public."UserRoles" r
         WHERE r."UserId" = auth.uid();
        IF v_author_name IS NOT NULL THEN
          NEW."AuthorName" := v_author_name;
        END IF;
      END IF;
    ELSE
      NEW."CreatedAt" := COALESCE(NEW."CreatedAt", now());
    END IF;
  ELSE
    NEW."AuthorId" := OLD."AuthorId";
    NEW."CreatedAt" := OLD."CreatedAt";
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      NEW."AuthorName" := OLD."AuthorName";
      IF NEW."IsPinned" IS DISTINCT FROM OLD."IsPinned" THEN
        RAISE EXCEPTION 'Chỉ Admin được thay đổi trạng thái ghim bài viết.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  NEW."UpdatedAt" := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.blog_posts_stamp() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_blog_posts_stamp ON public."BlogPosts";
CREATE TRIGGER trg_blog_posts_stamp
  BEFORE INSERT OR UPDATE ON public."BlogPosts"
  FOR EACH ROW EXECUTE FUNCTION public.blog_posts_stamp();

DROP POLICY IF EXISTS "mod_tools" ON public."BlogPosts";
CREATE POLICY "mod_tools" ON public."BlogPosts"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('tools')))
  WITH CHECK ((SELECT public.has_module('tools')));

ALTER TABLE public."PurchaseStatements"
  ADD COLUMN IF NOT EXISTS "BuyerAddress" text,
  ADD COLUMN IF NOT EXISTS "BankAccNo" text,
  ADD COLUMN IF NOT EXISTS "BankName" text,
  ADD COLUMN IF NOT EXISTS "BankBranch" text,
  ADD COLUMN IF NOT EXISTS "BankOwner" text,
  ADD COLUMN IF NOT EXISTS "CustomStkText" text;

ALTER TABLE public."RetailInvoices"
  ADD COLUMN IF NOT EXISTS "ShopName" text;

DROP POLICY IF EXISTS "inventory_tpl_all_access" ON public."InventoryCategoryTemplates";
DROP POLICY IF EXISTS "inventory_tpl_select" ON public."InventoryCategoryTemplates";
DROP POLICY IF EXISTS "inventory_tpl_insert" ON public."InventoryCategoryTemplates";
DROP POLICY IF EXISTS "inventory_tpl_update" ON public."InventoryCategoryTemplates";
DROP POLICY IF EXISTS "inventory_tpl_delete" ON public."InventoryCategoryTemplates";

CREATE POLICY "inventory_tpl_select" ON public."InventoryCategoryTemplates"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "inventory_tpl_insert" ON public."InventoryCategoryTemplates"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "inventory_tpl_update" ON public."InventoryCategoryTemplates"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "inventory_tpl_delete" ON public."InventoryCategoryTemplates"
  FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "inventory_items_all" ON public."InventoryItems";
DROP POLICY IF EXISTS "inventory_items_select" ON public."InventoryItems";
DROP POLICY IF EXISTS "inventory_items_insert" ON public."InventoryItems";
DROP POLICY IF EXISTS "inventory_items_update" ON public."InventoryItems";
DROP POLICY IF EXISTS "inventory_items_delete" ON public."InventoryItems";

CREATE POLICY "inventory_items_select" ON public."InventoryItems"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "inventory_items_insert" ON public."InventoryItems"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "inventory_items_update" ON public."InventoryItems"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "inventory_items_delete" ON public."InventoryItems"
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "purchase_statements_all" ON public."PurchaseStatements";
DROP POLICY IF EXISTS "purchase_statements_select" ON public."PurchaseStatements";
DROP POLICY IF EXISTS "purchase_statements_insert" ON public."PurchaseStatements";
DROP POLICY IF EXISTS "purchase_statements_update" ON public."PurchaseStatements";
DROP POLICY IF EXISTS "purchase_statements_delete" ON public."PurchaseStatements";

CREATE POLICY "purchase_statements_select" ON public."PurchaseStatements"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "purchase_statements_insert" ON public."PurchaseStatements"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "purchase_statements_update" ON public."PurchaseStatements"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "purchase_statements_delete" ON public."PurchaseStatements"
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "retail_invoices_all" ON public."RetailInvoices";
DROP POLICY IF EXISTS "retail_invoices_select" ON public."RetailInvoices";
DROP POLICY IF EXISTS "retail_invoices_insert" ON public."RetailInvoices";
DROP POLICY IF EXISTS "retail_invoices_update" ON public."RetailInvoices";
DROP POLICY IF EXISTS "retail_invoices_delete" ON public."RetailInvoices";

CREATE POLICY "retail_invoices_select" ON public."RetailInvoices"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "retail_invoices_insert" ON public."RetailInvoices"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "retail_invoices_update" ON public."RetailInvoices"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "retail_invoices_delete" ON public."RetailInvoices"
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "sale_catalog_all_access" ON public."SaleCatalogProfiles";
DROP POLICY IF EXISTS "sale_catalog_select" ON public."SaleCatalogProfiles";
DROP POLICY IF EXISTS "sale_catalog_insert" ON public."SaleCatalogProfiles";
DROP POLICY IF EXISTS "sale_catalog_update" ON public."SaleCatalogProfiles";
DROP POLICY IF EXISTS "sale_catalog_delete" ON public."SaleCatalogProfiles";

CREATE POLICY "sale_catalog_select" ON public."SaleCatalogProfiles"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "sale_catalog_insert" ON public."SaleCatalogProfiles"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "sale_catalog_update" ON public."SaleCatalogProfiles"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "sale_catalog_delete" ON public."SaleCatalogProfiles"
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "statement_tpl_all_access" ON public."StatementTemplates";
DROP POLICY IF EXISTS "statement_tpl_select" ON public."StatementTemplates";
DROP POLICY IF EXISTS "statement_tpl_insert" ON public."StatementTemplates";
DROP POLICY IF EXISTS "statement_tpl_update" ON public."StatementTemplates";
DROP POLICY IF EXISTS "statement_tpl_delete" ON public."StatementTemplates";

CREATE POLICY "statement_tpl_select" ON public."StatementTemplates"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "statement_tpl_insert" ON public."StatementTemplates"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "statement_tpl_update" ON public."StatementTemplates"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "statement_tpl_delete" ON public."StatementTemplates"
  FOR DELETE TO authenticated USING (true);

-- =====================================================================
-- M8: Chặn tài khoản deposit-only vượt guard_assigned_book_edit()
-- =====================================================================
CREATE OR REPLACE FUNCTION app_deposits.guard_assigned_book_edit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  editable text[] := ARRAY[
    'BookNumber', 'DepositType', 'Currency', 'ExchangeRate', 'Amount', 'InterestRate',
    'OpenDate', 'Tenor', 'TenorUnit', 'MaturityDate', 'InterestPaymentMethod', 'PaidInterest', 'Note'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM public.assigned_deposit_customers() c WHERE c."Id" IN (OLD."CustomerId", NEW."CustomerId"))
    AND NOT (
      NOT app_deposits.only_deposits()
      AND public.can_access_customer(OLD."CustomerId")
      AND public.can_access_customer(NEW."CustomerId")
    ) THEN
    IF OLD."IsClosed" OR OLD."MovedFromCollateralId" IS NOT NULL
      OR EXISTS (
        SELECT 1 FROM public."PledgeLoanSavingsBooks" p
        WHERE p."SavingsBookId" = OLD."Id" AND p."ReleasedDate" IS NULL
      )
      OR (to_jsonb(NEW) - editable) IS DISTINCT FROM (to_jsonb(OLD) - editable) THEN
      RAISE EXCEPTION 'Không có quyền sửa thông tin này của sổ tiết kiệm.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_deposits.guard_assigned_book_edit() FROM PUBLIC, anon, authenticated;

-- =====================================================================
-- M9: Catch-up DisbursementPayees, REVOKE anon 17 bảng, GRANT bảng cũ
-- =====================================================================
CREATE TABLE IF NOT EXISTS public."DisbursementPayees" (
  "Id"               text PRIMARY KEY,
  "FullName"         text NOT NULL,
  "NationalId"       text NOT NULL DEFAULT '',
  "IdCardIssueDate"  text,
  "IdCardIssuePlace" text,
  "AccountNumber"    text NOT NULL DEFAULT '',
  "BankName"         text NOT NULL DEFAULT '',
  "BankBranch"       text,
  "BankAccounts"     jsonb NOT NULL DEFAULT '[]'::jsonb,
  "CreatedAt"        timestamptz NOT NULL DEFAULT now(),
  "UpdatedAt"        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public."DisbursementPayees" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."DisbursementPayees" FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."DisbursementPayees" TO authenticated, service_role;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'DisbursementPayees'
      AND policyname <> 'mod_credit'
      AND ('public' = ANY(roles) OR 'anon' = ANY(roles))
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public."DisbursementPayees"', pol.policyname);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "disbursement_payees_all" ON public."DisbursementPayees";
DROP POLICY IF EXISTS "disbursement_payees_select" ON public."DisbursementPayees";
DROP POLICY IF EXISTS "disbursement_payees_insert" ON public."DisbursementPayees";
DROP POLICY IF EXISTS "disbursement_payees_update" ON public."DisbursementPayees";
DROP POLICY IF EXISTS "disbursement_payees_delete" ON public."DisbursementPayees";

CREATE POLICY "disbursement_payees_select" ON public."DisbursementPayees"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "disbursement_payees_insert" ON public."DisbursementPayees"
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "disbursement_payees_update" ON public."DisbursementPayees"
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "disbursement_payees_delete" ON public."DisbursementPayees"
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "mod_credit" ON public."DisbursementPayees";
CREATE POLICY "mod_credit" ON public."DisbursementPayees"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('credit')))
  WITH CHECK ((SELECT public.has_module('credit')));

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'RatePrograms',
    'RateProgramTiers',
    'RateProgramPrepaymentFees',
    'RateProgramFbeCodes',
    'DepositRateAuthorities',
    'RateProgramFeeOptions',
    'RateProgramConditions',
    'CofPrograms',
    'CofStandardRates',
    'CofRateItems',
    'InventoryItems',
    'PurchaseStatements',
    'RetailInvoices',
    'SaleCatalogProfiles',
    'InventoryCategoryTemplates',
    'StatementTemplates',
    'InventoryDebtItems'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon', t);
    END IF;
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'UserRoles',
    'Customers',
    'CreditContracts',
    'LoanContracts',
    'RepaymentSchedules',
    'Collaterals',
    'CollateralAppraisals',
    'MortgageContracts',
    'MortgageContractCollaterals',
    'MortgageContractCreditContracts',
    'CardContracts',
    'CardSupplementaryHolders',
    'PostLoanControlRecords',
    'DisbursementPayees',
    'RatePrograms',
    'RateProgramTiers',
    'RateProgramPrepaymentFees',
    'RateProgramFbeCodes',
    'DepositRateAuthorities',
    'RateProgramFeeOptions',
    'RateProgramConditions',
    'CofPrograms',
    'CofStandardRates',
    'CofRateItems',
    'QuizQuestions',
    'InventoryItems',
    'PurchaseStatements',
    'RetailInvoices',
    'SaleCatalogProfiles',
    'InventoryCategoryTemplates',
    'StatementTemplates',
    'Dispatches',
    'OfficialDocuments',
    'StorageRepos',
    'SystemConfig',
    'AiAnswerCache',
    'UserModules'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role', t);
    END IF;
  END LOOP;

  IF to_regclass('public."CustomerTransfers"') IS NOT NULL THEN
    REVOKE ALL ON TABLE public."CustomerTransfers" FROM PUBLIC, anon;
    REVOKE INSERT, UPDATE, DELETE ON TABLE public."CustomerTransfers" FROM authenticated;
    GRANT SELECT ON TABLE public."CustomerTransfers" TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."CustomerTransfers" TO service_role;
  END IF;

  FOREACH t IN ARRAY ARRAY[
    'Teams',
    'TeamMemberships',
    'TeamAuditLog',
    'KpiDefinitions',
    'KpiPeriods',
    'TeamKpiTargets',
    'MemberKpiTargets',
    'KpiAuditLog',
    'KpiInputBatches',
    'KpiObservations',
    'LoanProgressEntries',
    'LoanProgressHistory'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', t);
    END IF;
  END LOOP;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
