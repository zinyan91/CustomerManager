CREATE SCHEMA app_deposits;
REVOKE ALL ON SCHEMA app_deposits FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA app_deposits TO authenticated, service_role;

CREATE TABLE app_deposits."CustomerAssignments" (
  "CustomerId" bigint PRIMARY KEY REFERENCES public."Customers" ("Id") ON DELETE CASCADE,
  "OfficerCode" text NOT NULL REFERENCES public."LoanOfficers" ("Code") ON UPDATE CASCADE
);
CREATE INDEX ON app_deposits."CustomerAssignments" ("OfficerCode");
ALTER TABLE app_deposits."CustomerAssignments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_deposits."CustomerAssignments" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON app_deposits."CustomerAssignments" TO service_role;

CREATE FUNCTION public.assigned_deposit_customers()
RETURNS TABLE ("Id" bigint, "CifKh" text, "FullName" text, "ManagerCif" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT c."Id", c."CifKh"::text, c."FullName"::text, a."OfficerCode"
  FROM app_deposits."CustomerAssignments" a
  JOIN public."Customers" c ON c."Id" = a."CustomerId"
  JOIN public."LoanOfficers" o ON o."Code" = a."OfficerCode"
  JOIN public."UserRoles" u ON u."UserId" = o."UserId"
  WHERE u."UserId" = (SELECT auth.uid()) AND u."Role" = 'user'
    AND o."Position" IN ('controller', 'teller_cashier')
    AND c."ArchivedAt" IS NULL AND (SELECT public.has_module('credit'));
$$;
REVOKE ALL ON FUNCTION public.assigned_deposit_customers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assigned_deposit_customers() TO authenticated;

CREATE POLICY assigned_deposit_report_read ON public."CustomerDepositReportAccounts"
  FOR SELECT TO authenticated USING (
    "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers())
  );

CREATE POLICY assigned_savings_read ON public."SavingsBooks"
  FOR SELECT TO authenticated USING (
    "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers())
  );

CREATE POLICY assigned_savings_insert ON public."SavingsBooks"
  FOR INSERT TO authenticated WITH CHECK (
    "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers())
    AND NOT "IsClosed" AND "ClosedDate" IS NULL AND "ClosingInterest" IS NULL
    AND "MovedFromCollateralId" IS NULL
  );

CREATE POLICY assigned_savings_update ON public."SavingsBooks"
  FOR UPDATE TO authenticated USING (
    "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers())
  ) WITH CHECK (
    "CustomerId" IN (SELECT "Id" FROM public.assigned_deposit_customers())
  );

CREATE FUNCTION app_deposits.guard_assigned_book_edit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  editable text[] := ARRAY[
    'BookNumber', 'DepositType', 'Currency', 'ExchangeRate', 'Amount', 'InterestRate',
    'OpenDate', 'Tenor', 'TenorUnit', 'MaturityDate', 'InterestPaymentMethod', 'PaidInterest', 'Note'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM public.assigned_deposit_customers() c WHERE c."Id" IN (OLD."CustomerId", NEW."CustomerId"))
    AND NOT (public.can_access_customer(OLD."CustomerId") AND public.can_access_customer(NEW."CustomerId")) THEN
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

CREATE TRIGGER guard_assigned_book_edit BEFORE UPDATE ON public."SavingsBooks"
  FOR EACH ROW EXECUTE FUNCTION app_deposits.guard_assigned_book_edit();
