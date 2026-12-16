BEGIN;

CREATE TABLE public."KqkdDepartmentDebt" (
  "Period" date PRIMARY KEY,
  "Rows" jsonb NOT NULL CHECK (jsonb_typeof("Rows") = 'array')
);
ALTER TABLE public."KqkdDepartmentDebt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."KqkdDepartmentDebt" FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public."KqkdDepartmentDebt" TO authenticated;
GRANT ALL ON public."KqkdDepartmentDebt" TO service_role;
CREATE POLICY department_read ON public."KqkdDepartmentDebt" FOR SELECT TO authenticated
  USING ((SELECT public.can_read_department_reports() AND public.can_use_workspace_feature('reports')));

CREATE FUNCTION public.save_kqkd_with_debt_reports(
  sheet_data jsonb, expected_version bigint, deposit_reports jsonb, debt_reports jsonb
) RETURNS TABLE ("Version" bigint, "UpdatedAt" timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  saved_version bigint;
  saved_at timestamptz;
BEGIN
  IF (SELECT public.can_edit_business_result() AND public.can_use_workspace_feature('reports')) IS NOT TRUE THEN
    RAISE EXCEPTION 'Tài khoản không có quyền cập nhật kết quả kinh doanh.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_array_length(deposit_reports) > 0 THEN
    IF (SELECT public.can_read_department_reports()) IS NOT TRUE THEN
      RAISE EXCEPTION 'Tài khoản không có quyền cập nhật danh sách khách tiền gửi.' USING ERRCODE = '42501';
    END IF;
    SELECT r."Version", r."UpdatedAt" INTO saved_version, saved_at
    FROM public.save_kqkd_with_deposit_reports(sheet_data, expected_version, deposit_reports) r;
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

  INSERT INTO public."KqkdDepartmentDebt" ("Period", "Rows")
  SELECT r.day, r.rows FROM jsonb_to_recordset(debt_reports) AS r(day date, rows jsonb)
  ON CONFLICT ("Period") DO UPDATE SET "Rows" = EXCLUDED."Rows";
  RETURN QUERY SELECT saved_version, saved_at;
END;
$$;
REVOKE ALL ON FUNCTION public.save_kqkd_with_debt_reports(jsonb,bigint,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kqkd_with_debt_reports(jsonb,bigint,jsonb,jsonb) TO authenticated;

COMMIT;
