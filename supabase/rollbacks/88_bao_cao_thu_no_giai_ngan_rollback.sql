-- Rollback Migration 88: xóa bảng DisbursementReports (mất mọi kỳ thu nợ giải ngân đã nạp).
-- Giữ hàm can_use_report_center(): thuộc migration 87, bảng DebtGroupReports còn dùng.
BEGIN;

DROP TRIGGER IF EXISTS trg_disbursement_reports_stamp ON public."DisbursementReports";
DROP TABLE IF EXISTS public."DisbursementReports";
DROP FUNCTION IF EXISTS public.disbursement_reports_stamp();

COMMIT;
