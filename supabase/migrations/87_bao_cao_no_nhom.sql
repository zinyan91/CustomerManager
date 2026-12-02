-- =====================================================================
-- Migration 87: lưu "Báo cáo nợ" (file DS NỢ NHÓM hằng tháng) của Trung tâm báo cáo
-- =====================================================================
-- Mỗi kỳ (ngày cuối tháng) một dòng; "Rows" là mảng JSON các cột tô vàng của file gốc
-- (khuôn: src/types/debtReport.ts, DebtReportRow). Nạp lại cùng kỳ thì ghi đè dòng đó.
--
-- Quyền (giống trang Trung tâm báo cáo: module "credit" hoặc "tools"):
--   Xem, nạp mới, nạp đè : tài khoản có một trong hai module.
--   Xóa một kỳ           : người đã nạp kỳ đó, hoặc admin.
-- Người nạp và thời điểm ghi ở máy chủ, không tin giá trị gửi lên.
-- Từ 30/10/2026 bảng mới trong public không tự được GRANT, nên cấp quyền ngay trong migration.
--
-- Không đụng dữ liệu cũ. Gỡ lại: supabase/rollbacks/87_bao_cao_no_nhom_rollback.sql
-- ÁP DỤNG: TRƯỚC khi deploy mã mới.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."DebtGroupReports" (
  "Period"     date PRIMARY KEY,
  "FileName"   text NOT NULL,
  "Rows"       jsonb NOT NULL CHECK (jsonb_typeof("Rows") = 'array'),
  "RowCount"   integer NOT NULL CHECK ("RowCount" >= 0),
  "UploadedAt" timestamptz NOT NULL DEFAULT now(),
  "UploadedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS debt_group_reports_uploaded_by_idx ON public."DebtGroupReports" ("UploadedBy");

COMMENT ON TABLE public."DebtGroupReports" IS
  'Báo cáo nợ nhóm theo tháng nạp từ file Excel ngân hàng. Rows: mảng DebtReportRow (src/types/debtReport.ts).';

CREATE OR REPLACE FUNCTION public.can_use_report_center()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (public.has_module('credit') OR public.has_module('tools'));
$$;

REVOKE ALL ON FUNCTION public.can_use_report_center() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_use_report_center() TO authenticated;

CREATE OR REPLACE FUNCTION public.debt_group_reports_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW."UploadedAt" := now();
  NEW."UploadedBy" := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_debt_group_reports_stamp ON public."DebtGroupReports";
CREATE TRIGGER trg_debt_group_reports_stamp
  BEFORE INSERT OR UPDATE ON public."DebtGroupReports"
  FOR EACH ROW EXECUTE FUNCTION public.debt_group_reports_stamp();

GRANT SELECT, INSERT, UPDATE, DELETE ON public."DebtGroupReports" TO authenticated, service_role;
REVOKE ALL ON public."DebtGroupReports" FROM anon;

ALTER TABLE public."DebtGroupReports" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "debt_group_reports_select" ON public."DebtGroupReports";
CREATE POLICY "debt_group_reports_select" ON public."DebtGroupReports"
  FOR SELECT TO authenticated
  USING ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "debt_group_reports_insert" ON public."DebtGroupReports";
CREATE POLICY "debt_group_reports_insert" ON public."DebtGroupReports"
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "debt_group_reports_update" ON public."DebtGroupReports";
CREATE POLICY "debt_group_reports_update" ON public."DebtGroupReports"
  FOR UPDATE TO authenticated
  USING ((SELECT public.can_use_report_center()))
  WITH CHECK ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "debt_group_reports_delete" ON public."DebtGroupReports";
CREATE POLICY "debt_group_reports_delete" ON public."DebtGroupReports"
  FOR DELETE TO authenticated
  USING ((SELECT public.can_use_report_center()) AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.is_admin())));

COMMIT;
