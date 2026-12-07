BEGIN;

ALTER TABLE public."UserRoles"
  ADD COLUMN "EmployeeCode" text CHECK ("EmployeeCode" ~ '^[A-Za-z0-9_-]{1,32}$'),
  ADD COLUMN "RboLevel" smallint CHECK ("RboLevel" BETWEEN 1 AND 6),
  ADD CONSTRAINT "UserRoles_rbo_level_role" CHECK ("RboLevel" IS NULL OR "Role" = 'user');

CREATE UNIQUE INDEX user_roles_employee_code_unique
  ON public."UserRoles" (lower("EmployeeCode")) WHERE "EmployeeCode" IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."UserRoles" WHERE "UserId" = (SELECT auth.uid()) AND "Role" = 'master_admin'
  );
$$;

CREATE FUNCTION public.can_read_department_reports()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."UserRoles" WHERE "UserId" = (SELECT auth.uid()) AND "Role" IN ('master_admin', 'user_admin')
  );
$$;

CREATE FUNCTION public.is_srbo()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."UserRoles" WHERE "UserId" = (SELECT auth.uid()) AND "Role" = 'user_admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_read_department_reports(), public.is_srbo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_department_reports(), public.is_srbo() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_module(m text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    (SELECT public.can_read_department_reports())
    OR NOT EXISTS (SELECT 1 FROM public."UserModules" WHERE "UserId" = (SELECT auth.uid()))
    OR EXISTS (SELECT 1 FROM public."UserModules" WHERE "UserId" = (SELECT auth.uid()) AND m = ANY ("Modules"))
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_business_result()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT public.can_read_department_reports())
    OR ((SELECT public.has_module('tools')) AND EXISTS (
      SELECT 1 FROM public."BusinessResultEditors" WHERE "UserId" = (SELECT auth.uid())
    ));
$$;

CREATE FUNCTION public.department_debt_reports()
RETURNS SETOF public."DebtGroupReports"
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF NOT (SELECT public.can_read_department_reports()) THEN
    RAISE EXCEPTION 'Tài khoản không có quyền xem tổng quan phòng.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public."DebtGroupReports";
END;
$$;

REVOKE EXECUTE ON FUNCTION public.department_debt_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.department_debt_reports() TO authenticated;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'Customers', 'CreditContracts', 'LoanContracts', 'RepaymentSchedules', 'Collaterals',
    'CollateralAppraisals', 'PostLoanControlRecords', 'CardContracts',
    'CardSupplementaryHolders', 'MortgageContracts', 'MortgageContractCollaterals',
    'MortgageContractCreditContracts', 'SavingsBooks', 'PledgeLoans',
    'PledgeLoanSavingsBooks', 'PledgeLoanRepayments'
  ]
  LOOP
    EXECUTE format('CREATE POLICY srbo_read ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_srbo()))', table_name);
    EXECUTE format('CREATE POLICY srbo_block_insert ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_srbo()))', table_name);
    EXECUTE format('CREATE POLICY srbo_block_update ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT (SELECT public.is_srbo())) WITH CHECK (NOT (SELECT public.is_srbo()))', table_name);
    EXECUTE format('CREATE POLICY srbo_block_delete ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_srbo()))', table_name);
  END LOOP;
END;
$$;

CREATE FUNCTION public.prevent_srbo_customer_assignment()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW."OwnerId" IS NOT DISTINCT FROM OLD."OwnerId" THEN RETURN NEW; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public."UserRoles" WHERE "UserId" = NEW."OwnerId" AND "Role" = 'user_admin') THEN
    RAISE EXCEPTION 'SRBO không nhận phân công khách hàng.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_srbo_customer_assignment() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER prevent_srbo_customer_assignment BEFORE INSERT OR UPDATE OF "OwnerId"
  ON public."Customers" FOR EACH ROW EXECUTE FUNCTION public.prevent_srbo_customer_assignment();

CREATE OR REPLACE VIEW public."ContractPaidPrincipal"
WITH (security_invoker = off) AS
WITH goc AS MATERIALIZED (
  SELECT s."ContractId", SUM(
    CASE
      WHEN COALESCE(s."ActualPaidPrincipal", 0) > 0
        THEN COALESCE(s."ActualPaidPrincipal", 0) + COALESCE(s."PrepaidPrincipalAmount", 0)
      WHEN COALESCE(s."IsPaid", false) THEN COALESCE(s."PrincipalAmount", 0)
      ELSE COALESCE(s."PrepaidPrincipalAmount", 0)
    END
  )::numeric AS "PaidPrincipal"
  FROM public."RepaymentSchedules" s GROUP BY s."ContractId"
)
SELECT g."ContractId", g."PaidPrincipal" FROM goc g
WHERE (SELECT public.is_srbo()) OR public.can_access_contract(g."ContractId");

CREATE TABLE public."LoanTrackingReports" (
  "Period" date PRIMARY KEY,
  "FileName" text NOT NULL CHECK (length("FileName") BETWEEN 1 AND 255),
  "Rows" jsonb NOT NULL CHECK (jsonb_typeof("Rows") = 'array'),
  "RowCount" integer GENERATED ALWAYS AS (jsonb_array_length("Rows")) STORED
    CHECK ("RowCount" BETWEEN 1 AND 10000),
  "UploadedAt" timestamptz NOT NULL DEFAULT now(),
  "UploadedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX loan_tracking_reports_uploaded_by_idx ON public."LoanTrackingReports" ("UploadedBy");
CREATE TRIGGER loan_tracking_reports_stamp BEFORE INSERT OR UPDATE ON public."LoanTrackingReports"
  FOR EACH ROW EXECUTE FUNCTION public.debt_group_reports_stamp();

REVOKE ALL ON public."LoanTrackingReports" FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public."LoanTrackingReports" TO authenticated, service_role;
ALTER TABLE public."LoanTrackingReports" ENABLE ROW LEVEL SECURITY;
CREATE POLICY loan_tracking_select ON public."LoanTrackingReports" FOR SELECT TO authenticated
  USING ((SELECT public.can_read_department_reports()));
CREATE POLICY loan_tracking_insert ON public."LoanTrackingReports" FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.can_read_department_reports()));
CREATE POLICY loan_tracking_update ON public."LoanTrackingReports" FOR UPDATE TO authenticated
  USING ((SELECT public.can_read_department_reports()))
  WITH CHECK ((SELECT public.can_read_department_reports()));

COMMIT;
