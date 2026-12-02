-- =====================================================================
-- Migration 89: danh mục cán bộ quản lý (mã nhân viên → họ tên)
-- =====================================================================
-- File thu nợ giải ngân chỉ có mã cán bộ (MANV_QLTK). Bảng này giữ tên để các báo cáo dùng lại.
--
-- Quyền:
--   Xem            : tài khoản dùng được Trung tâm báo cáo (module "credit" hoặc "tools").
--   Thêm, sửa, xóa : admin.
-- Người sửa và thời điểm ghi ở máy chủ, không tin giá trị gửi lên.
-- Nạp sẵn 10 cán bộ; chạy lại không ghi đè tên đã sửa.
-- Từ 30/10/2026 bảng mới trong public không tự được GRANT, nên cấp quyền ngay trong migration.
--
-- Không đụng dữ liệu cũ. Gỡ lại: supabase/rollbacks/89_can_bo_quan_ly_rollback.sql
-- ÁP DỤNG: TRƯỚC khi deploy mã mới.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."LoanOfficers" (
  "Code"      text PRIMARY KEY CHECK ("Code" ~ '^[0-9A-Za-z]+$'),
  "Name"      text NOT NULL CHECK (length(btrim("Name")) > 0),
  "UpdatedAt" timestamptz NOT NULL DEFAULT now(),
  "UpdatedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS loan_officers_updated_by_idx ON public."LoanOfficers" ("UpdatedBy");

COMMENT ON TABLE public."LoanOfficers" IS
  'Cán bộ quản lý: mã nhân viên (MANV_QLTK trong file thu nợ giải ngân) và họ tên.';

CREATE OR REPLACE FUNCTION public.can_use_report_center()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (public.has_module('credit') OR public.has_module('tools'));
$$;

REVOKE ALL ON FUNCTION public.can_use_report_center() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_use_report_center() TO authenticated;

CREATE OR REPLACE FUNCTION public.loan_officers_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW."UpdatedAt" := now();
  NEW."UpdatedBy" := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_loan_officers_stamp ON public."LoanOfficers";
CREATE TRIGGER trg_loan_officers_stamp
  BEFORE INSERT OR UPDATE ON public."LoanOfficers"
  FOR EACH ROW EXECUTE FUNCTION public.loan_officers_stamp();

GRANT SELECT, INSERT, UPDATE, DELETE ON public."LoanOfficers" TO authenticated, service_role;
REVOKE ALL ON public."LoanOfficers" FROM anon;

ALTER TABLE public."LoanOfficers" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loan_officers_select" ON public."LoanOfficers";
CREATE POLICY "loan_officers_select" ON public."LoanOfficers"
  FOR SELECT TO authenticated
  USING ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "loan_officers_insert" ON public."LoanOfficers";
CREATE POLICY "loan_officers_insert" ON public."LoanOfficers"
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "loan_officers_update" ON public."LoanOfficers";
CREATE POLICY "loan_officers_update" ON public."LoanOfficers"
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "loan_officers_delete" ON public."LoanOfficers";
CREATE POLICY "loan_officers_delete" ON public."LoanOfficers"
  FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

INSERT INTO public."LoanOfficers" ("Code", "Name") VALUES
  ('003266029', 'NGUYỄN THANH TÙNG'),
  ('005218997', 'NGUYỄN THỊ XUÂN NHƯ'),
  ('005047615', 'NGUYỄN HỒNG PHÚC'),
  ('005331002', 'NGUYỄN CHÍ CƯỜNG'),
  ('005126275', 'NGÔ HUỲNH ANH TUẤN'),
  ('003133930', 'PHAN HUỆ HIỀN'),
  ('005163509', 'NGUYỄN HUỲNH NHƯ'),
  ('003189694', 'NGUYỄN THỊ HIỀN'),
  ('003153978', 'VOÒNG NGỌC MAI'),
  ('005247611', 'LẠI DƯƠNG CÔNG BẰNG')
ON CONFLICT ("Code") DO NOTHING;

COMMIT;
