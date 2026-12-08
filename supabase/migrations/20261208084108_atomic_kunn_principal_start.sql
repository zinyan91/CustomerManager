BEGIN;

CREATE OR REPLACE FUNCTION public.save_kunn_principal_start(
  contract_id bigint,
  previous_start date,
  next_start date,
  debt_group integer,
  schedule_changes jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  updated_count integer;
BEGIN
  IF jsonb_typeof(schedule_changes) IS DISTINCT FROM 'array' OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(schedule_changes) AS change
    WHERE (change->'after'->>'PrincipalAmount')::numeric IS NULL
       OR (change->'after'->>'PrincipalAmount')::numeric < 0
  ) OR (
    SELECT coalesce(sum((change->'after'->>'PrincipalAmount')::numeric -
                        (change->'before'->>'PrincipalAmount')::numeric), 0)
    FROM jsonb_array_elements(schedule_changes) AS change
  ) <> 0 THEN
    RAISE EXCEPTION 'Điều chỉnh ngày trả gốc làm thay đổi tổng gốc của lịch.';
  END IF;

  UPDATE public."LoanContracts" c
  SET "PrincipalRepaymentStartDate" = next_start, "DebtGroup" = coalesce(debt_group, c."DebtGroup")
  WHERE c."Id" = contract_id AND c."PrincipalRepaymentStartDate" IS NOT DISTINCT FROM previous_start;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ngày bắt đầu trả gốc đã thay đổi. Tải lại khế ước trước khi lưu.' USING ERRCODE = '40001';
  END IF;

  UPDATE public."RepaymentSchedules" s
  SET "PrincipalAmount" = (change->'after'->>'PrincipalAmount')::numeric,
      "TotalAmount" = (change->'after'->>'PrincipalAmount')::numeric + coalesce(s."InterestAmount", 0) + coalesce(s."OverdueInterestAmount", 0),
      "ActualPaidPrincipal" = (change->'after'->>'ActualPaidPrincipal')::numeric,
      "ActualPaidInterest" = (change->'after'->>'ActualPaidInterest')::numeric
  FROM jsonb_array_elements(schedule_changes) AS change
  WHERE s."ContractId" = contract_id AND s."Id" = (change->'before'->>'Id')::bigint
    AND to_jsonb(s) @> (change->'before');

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> jsonb_array_length(schedule_changes) THEN
    RAISE EXCEPTION 'Lịch trả nợ vừa thay đổi. Tải lại lịch trước khi lưu ngày trả gốc.' USING ERRCODE = '40001';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_kunn_principal_start(bigint, date, date, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kunn_principal_start(bigint, date, date, integer, jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
