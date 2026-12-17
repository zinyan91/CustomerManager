BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."CustomerDepositReportAccounts"
  ADD COLUMN "ReportCif" text,
  ADD COLUMN "ReportName" text,
  ALTER COLUMN "CustomerId" DROP NOT NULL,
  ADD CONSTRAINT deposit_account_identity CHECK ("CustomerId" IS NOT NULL OR
    ("ReportCif" IS NOT NULL AND "ReportCif" ~ '^[1-9][0-9]*$'));

ALTER TABLE public."CustomerDepositReports" ADD COLUMN "CreatedCustomers" integer NOT NULL DEFAULT 0;

CREATE POLICY pending_deposit_read ON public."CustomerDepositReportAccounts"
  FOR SELECT TO authenticated USING ("CustomerId" IS NULL AND (SELECT public.can_read_department_reports()));

CREATE OR REPLACE FUNCTION private.replace_deposit_accounts(report_day date, entries jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE created_count integer;
BEGIN
  IF public.can_read_department_reports() IS NOT TRUE THEN
    RAISE EXCEPTION 'Không có quyền cập nhật huy động.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_array_length(entries) NOT BETWEEN 1 AND 100000 OR entries IS NULL THEN
    RAISE EXCEPTION 'Danh sách tài khoản tiền gửi không hợp lệ.';
  END IF;
  IF EXISTS (SELECT FROM jsonb_array_elements(entries) e WHERE coalesce(e->>'cif','') !~ '^[1-9][0-9]*$') THEN
    RAISE EXCEPTION 'CIF tiền gửi không hợp lệ.';
  END IF;
  PERFORM 1 FROM public."CustomerDepositReports" WHERE "Period" = report_day FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Thiếu kỳ báo cáo huy động.'; END IF;
  LOCK TABLE public."Customers" IN SHARE ROW EXCLUSIVE MODE;
  WITH names AS (
    SELECT r.cif, nullif(regexp_replace(btrim(r.name), '\s+', ' ', 'g'), '') AS name
    FROM jsonb_to_recordset(entries) AS r(cif text, name text)
  )
  INSERT INTO public."Customers" ("CifKh","FullName","MaritalStatus")
  SELECT n.cif, min(n.name), NULL FROM names n
  WHERE length(n.cif) <= 9 AND NOT EXISTS (
    SELECT FROM public."Customers" c WHERE ltrim(btrim(c."CifKh"),'0') = n.cif
  )
  GROUP BY n.cif
  HAVING count(DISTINCT upper(n.name)) = 1 AND length(min(n.name)) BETWEEN 1 AND 250
    AND min(n.name) NOT IN ('-', '=""');
  GET DIAGNOSTICS created_count = ROW_COUNT;

  UPDATE public."CustomerDepositReports"
    SET "CreatedCustomers" = created_count,
        "CustomerCifs" = ARRAY(SELECT DISTINCT e->>'cif' FROM jsonb_array_elements(entries) e)
    WHERE "Period" = report_day;

  UPDATE public."CustomerDepositReportAccounts" SET "IsCurrent" = false
    WHERE "Period" = report_day AND "IsCurrent";

  WITH customers AS (
    SELECT ltrim(btrim("CifKh"), '0') AS cif, min("Id") AS id FROM public."Customers"
    GROUP BY 1 HAVING count(*) = 1
  )
  INSERT INTO public."CustomerDepositReportAccounts" AS a
    ("Period","CustomerId","ReportCif","ReportName","Account","CoreAccount","BalanceVnd","InterestPercent","OpenDate","MaturityDate","IsCurrent")
  SELECT report_day, c.id, r.cif, nullif(btrim(r.name), ''), r.account, r.core, r.balance, r.rate, r.opened, r.maturity, true
  FROM jsonb_to_recordset(entries) AS r(cif text, name text, account text, core text, balance numeric, rate numeric, opened date, maturity date)
  LEFT JOIN customers c ON c.cif = r.cif
  ON CONFLICT ("Period","Account") DO UPDATE SET
    "ReportCif" = excluded."ReportCif", "ReportName" = excluded."ReportName",
    "CustomerId" = excluded."CustomerId", "CoreAccount" = excluded."CoreAccount",
    "BalanceVnd" = excluded."BalanceVnd", "InterestPercent" = excluded."InterestPercent",
    "OpenDate" = excluded."OpenDate", "MaturityDate" = excluded."MaturityDate", "IsCurrent" = true;
END;
$$;

CREATE FUNCTION public.deposit_import_stats(report_day date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object('created', d."CreatedCustomers", 'pending', (
    SELECT count(DISTINCT "ReportCif") FROM public."CustomerDepositReportAccounts"
    WHERE "Period" = report_day AND "CustomerId" IS NULL AND "IsCurrent"
  )) FROM public."CustomerDepositReports" d WHERE d."Period" = report_day;
$$;
REVOKE ALL ON FUNCTION public.deposit_import_stats(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deposit_import_stats(date) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
