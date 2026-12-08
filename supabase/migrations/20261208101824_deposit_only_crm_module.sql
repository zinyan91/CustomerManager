ALTER TABLE public."UserModules" DROP CONSTRAINT "UserModules_known_modules";
ALTER TABLE public."UserModules" ADD CONSTRAINT "UserModules_known_modules"
  CHECK ("Modules" <@ ARRAY['credit', 'deposit', 'rates', 'dispatch', 'storage', 'inventory', 'quiz', 'tools']::text[]);

CREATE FUNCTION app_deposits.only_deposits()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."UserModules" m
    WHERE m."UserId" = (SELECT auth.uid()) AND 'deposit' = ANY(m."Modules")
      AND NOT ('credit' = ANY(m."Modules"))
  );
$$;
REVOKE ALL ON FUNCTION app_deposits.only_deposits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_deposits.only_deposits() TO authenticated;

CREATE OR REPLACE FUNCTION public.assigned_deposit_customers()
RETURNS TABLE ("Id" bigint, "CifKh" text, "FullName" text, "ManagerCif" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c."Id", c."CifKh"::text, c."FullName"::text, a."OfficerCode"
  FROM app_deposits."CustomerAssignments" a
  JOIN public."Customers" c ON c."Id" = a."CustomerId"
  JOIN public."LoanOfficers" o ON o."Code" = a."OfficerCode"
  JOIN public."UserRoles" u ON u."UserId" = o."UserId"
  WHERE u."UserId" = (SELECT auth.uid()) AND u."Role" = 'user'
    AND o."Position" IN ('controller', 'teller_cashier') AND c."ArchivedAt" IS NULL
    AND (SELECT public.has_module('credit') OR public.has_module('deposit'));
$$;

CREATE POLICY deposit_scope_on_savings ON public."SavingsBooks"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT app_deposits.only_deposits()) OR "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers()));
CREATE POLICY deposit_scope_no_delete ON public."SavingsBooks"
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT app_deposits.only_deposits()));

CREATE POLICY deposit_scope_on_report ON public."CustomerDepositReportAccounts"
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT (SELECT app_deposits.only_deposits()) OR "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers()));

CREATE POLICY deposit_scope_on_pledges ON public."PledgeLoans"
  AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT app_deposits.only_deposits()));
CREATE POLICY deposit_scope_on_pledge_books ON public."PledgeLoanSavingsBooks"
  AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT app_deposits.only_deposits()));
CREATE POLICY deposit_scope_on_pledge_payments ON public."PledgeLoanRepayments"
  AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT app_deposits.only_deposits()));

CREATE POLICY deposit_scope_on_blog ON public."BlogPosts"
  AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT app_deposits.only_deposits()));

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
  WHERE NOT (SELECT app_deposits.only_deposits())
  GROUP BY s."ContractId"
)
SELECT p."ContractId", p."PaidPrincipal" FROM paid p
WHERE (SELECT public.is_srbo()) OR public.can_access_contract(p."ContractId");
