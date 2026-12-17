BEGIN;

ALTER TABLE public."CustomerDepositReportAccounts" ADD COLUMN "IsCurrent" boolean NOT NULL DEFAULT true;
CREATE POLICY active_deposit_accounts ON public."CustomerDepositReportAccounts"
  AS RESTRICTIVE FOR SELECT TO authenticated USING ("IsCurrent");

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE FUNCTION private.replace_deposit_accounts(report_day date, entries jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  missing integer;
BEGIN
  IF public.can_read_department_reports() IS NOT TRUE THEN
    RAISE EXCEPTION 'Không có quyền cập nhật huy động.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_array_length(entries) NOT BETWEEN 1 AND 100000 OR entries IS NULL THEN
    RAISE EXCEPTION 'Danh sách tài khoản tiền gửi không hợp lệ.';
  END IF;
  PERFORM 1 FROM public."CustomerDepositReports" WHERE "Period" = report_day FOR UPDATE;
  UPDATE public."CustomerDepositReportAccounts" SET "IsCurrent" = false
    WHERE "Period" = report_day AND "IsCurrent";

  WITH customers AS (
    SELECT ltrim(btrim("CifKh"), '0') AS cif, min("Id") AS id FROM public."Customers"
    GROUP BY 1 HAVING count(*) = 1
  )
  INSERT INTO public."CustomerDepositReportAccounts" AS a
    ("Period","CustomerId","Account","CoreAccount","BalanceVnd","InterestPercent","OpenDate","MaturityDate","IsCurrent")
  SELECT report_day, c.id, r.account, r.core, r.balance, r.rate, r.opened, r.maturity, true
  FROM jsonb_to_recordset(entries) AS r(cif text, account text, core text, balance numeric, rate numeric, opened date, maturity date)
  JOIN customers c ON c.cif = r.cif AND r.cif ~ '^[1-9][0-9]*$'
  ON CONFLICT ("Period","Account") DO UPDATE SET
    "CustomerId" = excluded."CustomerId", "CoreAccount" = excluded."CoreAccount",
    "BalanceVnd" = excluded."BalanceVnd", "InterestPercent" = excluded."InterestPercent",
    "OpenDate" = excluded."OpenDate", "MaturityDate" = excluded."MaturityDate", "IsCurrent" = true;
  GET DIAGNOSTICS missing = ROW_COUNT;
  missing := jsonb_array_length(entries) - missing;
  IF missing > 0 THEN
    RAISE EXCEPTION 'Có % tài khoản tiền gửi chưa khớp duy nhất một CIF trong CRM.', missing;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.replace_deposit_accounts(date,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.replace_deposit_accounts(date,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_kqkd_with_deposit_reports(sheet_data jsonb, expected_version bigint, deposit_reports jsonb)
RETURNS TABLE ("Version" bigint, "UpdatedAt" timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  saved_version bigint;
  saved_at timestamptz;
BEGIN
  IF NOT (SELECT public.can_read_department_reports()) THEN
    RAISE EXCEPTION 'Tài khoản không có quyền cập nhật danh sách khách tiền gửi.' USING ERRCODE = '42501';
  END IF;
  IF expected_version IS NULL THEN
    INSERT INTO public."BusinessResultSheets" AS s ("Id", "Data", "Version")
    VALUES ('kqkd', sheet_data, 1)
    ON CONFLICT ("Id") DO NOTHING
    RETURNING s."Version", s."UpdatedAt" INTO saved_version, saved_at;
  ELSE
    UPDATE public."BusinessResultSheets" s
    SET "Data" = sheet_data, "Version" = expected_version + 1
    WHERE s."Id" = 'kqkd' AND s."Version" = expected_version
    RETURNING s."Version", s."UpdatedAt" INTO saved_version, saved_at;
  END IF;
  IF saved_version IS NULL THEN RAISE EXCEPTION 'Bảng đã thay đổi.' USING ERRCODE = '40001'; END IF;

  INSERT INTO public."CustomerDepositReports" ("Period", "CustomerCifs")
  SELECT r.day, r.cifs FROM jsonb_to_recordset(deposit_reports) AS r(day date, cifs text[])
  ON CONFLICT ("Period") DO UPDATE SET "CustomerCifs" = EXCLUDED."CustomerCifs";
  PERFORM private.replace_deposit_accounts(r.day, r.accounts)
    FROM jsonb_to_recordset(deposit_reports) AS r(day date, accounts jsonb)
    WHERE r.accounts IS NOT NULL;
  RETURN QUERY SELECT saved_version, saved_at;
END;
$$;

REVOKE ALL ON FUNCTION public.save_kqkd_with_deposit_reports(jsonb, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_kqkd_with_deposit_reports(jsonb, bigint, jsonb) TO authenticated;

COMMIT;
