-- Rollback Migration 89: xóa bảng LoanOfficers (mất danh mục tên cán bộ quản lý).
-- Giữ hàm can_use_report_center(): thuộc migration 87, các bảng báo cáo khác còn dùng.
BEGIN;

DROP TRIGGER IF EXISTS trg_loan_officers_stamp ON public."LoanOfficers";
DROP TABLE IF EXISTS public."LoanOfficers";
DROP FUNCTION IF EXISTS public.loan_officers_stamp();

COMMIT;
