BEGIN;

CREATE FUNCTION public.save_kqkd_with_disbursements(
  sheet_data jsonb, expected_version bigint, deposit_reports jsonb, debt_reports jsonb, disbursements jsonb
) RETURNS TABLE ("Version" bigint, "UpdatedAt" timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  RETURN QUERY SELECT * FROM public.save_kqkd_with_debt_reports(
    sheet_data, expected_version, deposit_reports, debt_reports
  );
  INSERT INTO public."DisbursementReports" ("Period","FileName","Rows","RowCount")
  SELECT r.period, r."fileName", r.rows, jsonb_array_length(r.rows)
  FROM jsonb_to_recordset(disbursements) AS r(period date, "fileName" text, rows jsonb)
  ON CONFLICT ("Period") DO UPDATE SET
    "FileName" = EXCLUDED."FileName", "Rows" = EXCLUDED."Rows", "RowCount" = EXCLUDED."RowCount";
END;
$$;
REVOKE ALL ON FUNCTION public.save_kqkd_with_disbursements(jsonb,bigint,jsonb,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kqkd_with_disbursements(jsonb,bigint,jsonb,jsonb,jsonb) TO authenticated;

COMMIT;
