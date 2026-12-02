-- Rollback Migration 87: xóa bảng DebtGroupReports (mất mọi kỳ báo cáo nợ đã nạp) và hàm kèm theo.
BEGIN;

DROP TRIGGER IF EXISTS trg_debt_group_reports_stamp ON public."DebtGroupReports";
DROP TABLE IF EXISTS public."DebtGroupReports";
DROP FUNCTION IF EXISTS public.debt_group_reports_stamp();
DROP FUNCTION IF EXISTS public.can_use_report_center();

COMMIT;
