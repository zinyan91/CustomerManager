BEGIN;

CREATE OR REPLACE FUNCTION public.delete_kunn_with_schedule(contract_id bigint)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public."LoanContracts" WHERE "Id" = contract_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy khế ước hoặc bạn không có quyền truy cập.';
  END IF;
  DELETE FROM public."RepaymentSchedules" WHERE "ContractId" = contract_id;
  IF EXISTS (SELECT 1 FROM public."RepaymentSchedules" WHERE "ContractId" = contract_id) THEN
    RAISE EXCEPTION 'Không thể xóa toàn bộ lịch trả nợ của khế ước.';
  END IF;
  DELETE FROM public."LoanContracts" WHERE "Id" = contract_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bạn không có quyền xóa khế ước này.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_kunn_with_schedule(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_kunn_with_schedule(bigint) TO authenticated;

COMMIT;
