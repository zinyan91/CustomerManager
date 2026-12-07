BEGIN;

CREATE FUNCTION public.save_kqkd_with_deposit_reports(sheet_data jsonb, expected_version bigint, deposit_reports jsonb)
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
  RETURN QUERY SELECT saved_version, saved_at;
END;
$$;

REVOKE ALL ON FUNCTION public.save_kqkd_with_deposit_reports(jsonb, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_kqkd_with_deposit_reports(jsonb, bigint, jsonb) TO authenticated;

COMMIT;
