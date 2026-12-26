BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION app_team.can_view_team(p_team uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT app_team.account_active() AND public.has_module('credit') AND (
    (SELECT public.can_read_department_reports()) OR EXISTS (
      SELECT 1 FROM public."TeamMemberships" m
      JOIN public."Teams" t ON t."Id" = m."TeamId"
      WHERE m."TeamId" = p_team AND m."UserId" = (SELECT auth.uid()) AND t."IsActive"
        AND m."EffectiveFrom" <= statement_timestamp()
        AND (m."EffectiveTo" IS NULL OR m."EffectiveTo" > statement_timestamp())
    )
  );
$$;

CREATE OR REPLACE FUNCTION app_team.can_lead_team(p_team uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT app_team.account_active() AND public.has_module('credit') AND (
    (SELECT public.can_read_department_reports()) OR EXISTS (
      SELECT 1 FROM public."TeamMemberships" m
      JOIN public."Teams" t ON t."Id" = m."TeamId"
      WHERE m."TeamId" = p_team AND m."UserId" = (SELECT auth.uid()) AND t."IsActive"
        AND m."TeamRole" = 'leader' AND m."EffectiveFrom" <= statement_timestamp()
        AND (m."EffectiveTo" IS NULL OR m."EffectiveTo" > statement_timestamp())
    )
  );
$$;

REVOKE ALL ON FUNCTION app_team.can_view_team(uuid), app_team.can_lead_team(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_team.can_view_team(uuid), app_team.can_lead_team(uuid) TO authenticated;

DROP POLICY IF EXISTS progress_read ON public."LoanProgressEntries";
CREATE POLICY progress_read ON public."LoanProgressEntries" FOR SELECT TO authenticated
  USING (app_team.account_active() AND public.has_module('credit') AND (
    ("TeamId" IS NOT NULL AND app_team.can_view_team("TeamId"))
    OR ("TeamId" IS NULL AND ("OwnerId" = (SELECT auth.uid()) OR (SELECT public.can_read_department_reports())))
  ));

DROP POLICY IF EXISTS progress_update ON public."LoanProgressEntries";
CREATE POLICY progress_update ON public."LoanProgressEntries" FOR UPDATE TO authenticated
  USING (app_team.can_write_progress_team("TeamId")
    OR ("TeamId" IS NULL AND app_team.account_active() AND public.has_module('credit') AND (SELECT public.can_read_department_reports())))
  WITH CHECK (app_team.can_write_progress_team("TeamId"));

CREATE OR REPLACE FUNCTION public.save_kqkd_with_debt_reports(
  sheet_data jsonb, expected_version bigint, deposit_reports jsonb, debt_reports jsonb
) RETURNS TABLE ("Version" bigint, "UpdatedAt" timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  saved_version bigint;
  saved_at timestamptz;
  v_deposit_reports jsonb := COALESCE(deposit_reports, '[]'::jsonb);
  v_debt_reports jsonb := COALESCE(debt_reports, '[]'::jsonb);
BEGIN
  IF (SELECT public.can_edit_business_result() AND public.can_use_workspace_feature('reports')) IS NOT TRUE THEN
    RAISE EXCEPTION 'Tài khoản không có quyền cập nhật kết quả kinh doanh.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(v_deposit_reports) <> 'array' THEN
    RAISE EXCEPTION 'Danh sách báo cáo tiền gửi phải là mảng.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(v_debt_reports) <> 'array' THEN
    RAISE EXCEPTION 'Danh sách báo cáo dư nợ phòng phải là mảng.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(v_debt_reports) > 0 THEN
    IF (SELECT public.can_read_department_reports()) IS NOT TRUE THEN
      RAISE EXCEPTION 'Tài khoản không có quyền cập nhật dư nợ toàn phòng.' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_debt_reports) AS elem
      WHERE jsonb_typeof(elem) IS DISTINCT FROM 'object'
        OR jsonb_typeof(elem->'day') IS DISTINCT FROM 'string'
        OR NULLIF(btrim(elem->>'day'), '') IS NULL
        OR jsonb_typeof(elem->'rows') IS DISTINCT FROM 'array'
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(elem->'rows') = 'array' THEN elem->'rows' ELSE '[]'::jsonb END
          ) AS item
          WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
        )
    ) THEN
      RAISE EXCEPTION 'Dữ liệu dư nợ toàn phòng không đúng định dạng.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF jsonb_array_length(v_deposit_reports) > 0 THEN
    IF (SELECT public.can_read_department_reports()) IS NOT TRUE THEN
      RAISE EXCEPTION 'Tài khoản không có quyền cập nhật danh sách khách tiền gửi.' USING ERRCODE = '42501';
    END IF;
    SELECT r."Version", r."UpdatedAt" INTO saved_version, saved_at
    FROM public.save_kqkd_with_deposit_reports(sheet_data, expected_version, v_deposit_reports) r;
  ELSIF expected_version IS NULL THEN
    INSERT INTO public."BusinessResultSheets" AS s ("Id", "Data", "Version")
    VALUES ('kqkd', sheet_data, 1) ON CONFLICT ("Id") DO NOTHING
    RETURNING s."Version", s."UpdatedAt" INTO saved_version, saved_at;
  ELSE
    UPDATE public."BusinessResultSheets" s SET "Data" = sheet_data, "Version" = expected_version + 1
    WHERE s."Id" = 'kqkd' AND s."Version" = expected_version
    RETURNING s."Version", s."UpdatedAt" INTO saved_version, saved_at;
  END IF;
  IF saved_version IS NULL THEN RAISE EXCEPTION 'Bảng đã thay đổi.' USING ERRCODE = '40001'; END IF;

  IF jsonb_array_length(v_debt_reports) > 0 THEN
    INSERT INTO public."KqkdDepartmentDebt" ("Period", "Rows")
    SELECT r.day, r.rows FROM jsonb_to_recordset(v_debt_reports) AS r(day date, rows jsonb)
    ON CONFLICT ("Period") DO UPDATE SET "Rows" = EXCLUDED."Rows";
  END IF;
  RETURN QUERY SELECT saved_version, saved_at;
END;
$$;

REVOKE ALL ON FUNCTION public.save_kqkd_with_debt_reports(jsonb, bigint, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kqkd_with_debt_reports(jsonb, bigint, jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.debt_group_reports_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW."UploadedAt" := now();
  IF TG_OP = 'INSERT' THEN
    NEW."UploadedBy" := auth.uid();
  ELSE
    NEW."UploadedBy" := OLD."UploadedBy";
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.disbursement_reports_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW."UploadedAt" := now();
  IF TG_OP = 'INSERT' THEN
    NEW."UploadedBy" := auth.uid();
  ELSE
    NEW."UploadedBy" := OLD."UploadedBy";
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.debt_group_reports_stamp(), public.disbursement_reports_stamp() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "debt_group_reports_update" ON public."DebtGroupReports";
CREATE POLICY "debt_group_reports_update" ON public."DebtGroupReports"
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.can_use_report_center())
    AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.can_read_department_reports()))
  )
  WITH CHECK (
    (SELECT public.can_use_report_center())
    AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.can_read_department_reports()))
  );

DROP POLICY IF EXISTS "disbursement_reports_update" ON public."DisbursementReports";
CREATE POLICY "disbursement_reports_update" ON public."DisbursementReports"
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.can_use_report_center())
    AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.can_read_department_reports()))
  )
  WITH CHECK (
    (SELECT public.can_use_report_center())
    AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.can_read_department_reports()))
  );

DROP POLICY IF EXISTS "mod_savings_books" ON public."SavingsBooks";
CREATE POLICY "mod_savings_books" ON public."SavingsBooks"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('credit') OR public.has_module('deposit')))
  WITH CHECK ((SELECT public.has_module('credit') OR public.has_module('deposit')));

DROP POLICY IF EXISTS "mod_credit" ON public."PledgeLoans";
CREATE POLICY "mod_credit" ON public."PledgeLoans"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('credit')))
  WITH CHECK ((SELECT public.has_module('credit')));

DROP POLICY IF EXISTS "mod_credit" ON public."PledgeLoanSavingsBooks";
CREATE POLICY "mod_credit" ON public."PledgeLoanSavingsBooks"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('credit')))
  WITH CHECK ((SELECT public.has_module('credit')));

DROP POLICY IF EXISTS "mod_credit" ON public."PledgeLoanRepayments";
CREATE POLICY "mod_credit" ON public."PledgeLoanRepayments"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_module('credit')))
  WITH CHECK ((SELECT public.has_module('credit')));

CREATE OR REPLACE FUNCTION public.customer_portfolio_classification(customer_ids bigint[])
RETURNS TABLE ("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "DebtGroup" integer, "DebtPeriod" date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH allow_reports AS MATERIALIZED (
    SELECT (SELECT public.can_read_department_reports()) OR (SELECT public.can_use_workspace_feature('reports')) AS ok
  ), visible AS MATERIALIZED (
    SELECT c."Id", ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public."Customers" c
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND (SELECT public.has_module('credit'))
      AND NOT (SELECT app_deposits.only_deposits())
      AND cardinality(customer_ids) <= 250 AND c."Id" = ANY(customer_ids)
      AND ((SELECT public.can_read_department_reports()) OR c."OwnerId" = (SELECT auth.uid()))
  ), debt_report AS (
    SELECT "Period", "Rows" FROM public."DebtGroupReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
  ), debt AS (
    SELECT ltrim(btrim(r->>'customerCode'), '0') AS cif, d."Period",
      max(CASE
        WHEN r->>'cicGroup' ~ '^[1-5]$' THEN (r->>'cicGroup')::integer
        WHEN r->>'selfGroup' ~ '^[1-5]$' THEN (r->>'selfGroup')::integer
      END) AS debt_group,
      sum(CASE WHEN jsonb_typeof(r->'totalDebt') = 'number' THEN (r->>'totalDebt')::numeric ELSE 0 END) AS balance
    FROM debt_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    GROUP BY 1, 2
  ), loan_report AS (
    SELECT "Period", "Rows" FROM public."LoanTrackingReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
  ), loan_cifs AS (
    SELECT DISTINCT ltrim(btrim(r->>'customerCode'), '0') AS cif
    FROM loan_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    WHERE CASE
      WHEN jsonb_typeof(r->'convertedBalance') = 'number' THEN (r->>'convertedBalance')::numeric
      WHEN jsonb_typeof(r->'balance') = 'number' THEN (r->>'balance')::numeric
      ELSE 0
    END > 0
  ), deposit_report AS (
    SELECT "CustomerCifs" FROM public."CustomerDepositReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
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
    COALESCE(c.cif = ANY(dr."CustomerCifs"), false) OR EXISTS (
      SELECT 1 FROM public."SavingsBooks" s WHERE s."CustomerId" = c."Id" AND NOT COALESCE(s."IsClosed", false)
    ),
    d.debt_group, CASE WHEN d.debt_group IS NOT NULL THEN d."Period" END
  FROM visible c
  LEFT JOIN debt d ON c.cif <> '' AND d.cif = c.cif
  LEFT JOIN loan_cifs lc ON c.cif <> '' AND lc.cif = c.cif
  LEFT JOIN deposit_report dr ON true;
$$;

CREATE OR REPLACE FUNCTION public.customer_portfolio_classification_v2(customer_ids bigint[])
RETURNS TABLE ("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "HasPledge" boolean, "DebtGroup" integer, "DebtPeriod" date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH allow_reports AS MATERIALIZED (
    SELECT (SELECT public.can_read_department_reports()) OR (SELECT public.can_use_workspace_feature('reports')) AS ok
  ), visible AS MATERIALIZED (
    SELECT base.*, ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public.customer_portfolio_classification(customer_ids) base
    JOIN public."Customers" c ON c."Id" = base."CustomerId"
    WHERE (SELECT public.has_module('credit'))
      AND NOT (SELECT app_deposits.only_deposits())
  ), latest AS (
    SELECT "Rows" FROM public."DisbursementReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
  ), active_products AS (
    SELECT ltrim(btrim(row->>'customerCode'), '0') AS cif,
      btrim(regexp_replace(upper(row->>'loanType'), '[_[:space:]]+', ' ', 'g')) AS product
    FROM latest CROSS JOIN LATERAL jsonb_array_elements("Rows") AS row
    WHERE jsonb_typeof(row->'closingBalance') = 'number' AND (row->>'closingBalance')::numeric > 0
  ), report_products AS (
    SELECT cif, bool_or(product = 'TDCN CV CAM CO STK VND') AS pledge,
      bool_or(product <> '' AND product <> 'TDCN CV CAM CO STK VND') AS loan
    FROM active_products GROUP BY cif
  ), scoped_products AS (
    SELECT c.*, coalesce(p.pledge, false) OR EXISTS (
      SELECT 1 FROM public."PledgeLoans" l WHERE l."CustomerId" = c."CustomerId" AND NOT l."IsClosed"
    ) OR coalesce(crm.pledge, false) AS has_pledge,
      coalesce(p.loan, false) OR coalesce(crm.loan, false) AS confirmed_loan
    FROM visible c
    LEFT JOIN report_products p ON c.cif <> '' AND p.cif = c.cif
    LEFT JOIN LATERAL (
      SELECT bool_or(active.method IS NOT DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS pledge,
        bool_or(active.method IS DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS loan
      FROM (
        SELECT l."LoanMethod" AS method FROM public."LoanContracts" l
        WHERE l."CustomerId" = c."CustomerId" AND NOT coalesce(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
        UNION ALL
        SELECT h."LoanMethod" FROM public."CreditContracts" h
        WHERE h."CustomerId" = c."CustomerId" AND NOT coalesce(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
      ) active
    ) crm ON true
  )
  SELECT c."CustomerId", c.confirmed_loan OR (c."HasLoan" AND NOT c.has_pledge),
    c."HasDeposit", c.has_pledge, c."DebtGroup", c."DebtPeriod"
  FROM scoped_products c;
$$;

REVOKE ALL ON FUNCTION public.customer_portfolio_classification(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_portfolio_classification(bigint[]) TO authenticated;
REVOKE ALL ON FUNCTION public.customer_portfolio_classification_v2(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_portfolio_classification_v2(bigint[]) TO authenticated;

CREATE OR REPLACE VIEW public."ContractPaidPrincipal"
WITH (security_invoker = off) AS
WITH paid AS MATERIALIZED (
  SELECT s."ContractId", SUM(
    CASE
      WHEN COALESCE(s."ActualPaidPrincipal", 0) > 0
        THEN COALESCE(s."ActualPaidPrincipal", 0) + COALESCE(s."PrepaidPrincipalAmount", 0)
      WHEN COALESCE(s."IsPaid", false) THEN COALESCE(s."PrincipalAmount", 0)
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

REVOKE ALL ON FUNCTION public.refresh_all_debt_groups() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
