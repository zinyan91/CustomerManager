BEGIN;

CREATE OR REPLACE FUNCTION public.save_kunn_principal_plan(
  contract_id bigint,
  previous_start date,
  next_start date,
  previous_monthly numeric,
  next_monthly numeric,
  debt_group integer,
  schedule_changes jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  UPDATE public."LoanContracts" c
  SET "MonthlyPrincipalAmount" = next_monthly
  WHERE c."Id" = contract_id AND c."MonthlyPrincipalAmount" IS NOT DISTINCT FROM previous_monthly;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gốc mỗi kỳ đã thay đổi. Tải lại khế ước trước khi lưu.' USING ERRCODE = '40001';
  END IF;

  PERFORM public.save_kunn_principal_start(contract_id, previous_start, next_start, debt_group, schedule_changes);
END;
$$;

REVOKE ALL ON FUNCTION public.save_kunn_principal_plan(bigint, date, date, numeric, numeric, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kunn_principal_plan(bigint, date, date, numeric, numeric, integer, jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
