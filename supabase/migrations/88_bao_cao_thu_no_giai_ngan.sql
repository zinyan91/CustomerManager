-- =====================================================================
-- Migration 88: lưu "Thu nợ giải ngân" (file biến động dư nợ từng khoản vay hằng tháng) của Trung tâm báo cáo
-- =====================================================================
-- Mỗi kỳ (ngày cuối tháng) một dòng; "Rows" là mảng JSON các cột tô vàng của file gốc
-- (khuôn: src/types/disbursementReport.ts, DisbursementRow). Nạp lại cùng kỳ thì ghi đè dòng đó.
--
-- Quyền giống "DebtGroupReports" (migration 87):
--   Xem, nạp mới, nạp đè : tài khoản có module "credit" hoặc "tools".
--   Xóa một kỳ           : người đã nạp kỳ đó, hoặc admin.
-- Người nạp và thời điểm ghi ở máy chủ, không tin giá trị gửi lên.
-- Hàm can_use_report_center() đã có ở migration 87; tạo lại (giữ nguyên) để migration này chạy độc lập.
-- Từ 30/10/2026 bảng mới trong public không tự được GRANT, nên cấp quyền ngay trong migration.
--
-- Không đụng dữ liệu cũ. Gỡ lại: supabase/rollbacks/88_bao_cao_thu_no_giai_ngan_rollback.sql
-- ÁP DỤNG: TRƯỚC khi deploy mã mới.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."DisbursementReports" (
  "Period"     date PRIMARY KEY,
  "FileName"   text NOT NULL,
  "Rows"       jsonb NOT NULL CHECK (jsonb_typeof("Rows") = 'array'),
  "RowCount"   integer NOT NULL CHECK ("RowCount" >= 0),
  "UploadedAt" timestamptz NOT NULL DEFAULT now(),
  "UploadedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS disbursement_reports_uploaded_by_idx ON public."DisbursementReports" ("UploadedBy");

COMMENT ON TABLE public."DisbursementReports" IS
  'Báo cáo thu nợ – giải ngân theo tháng nạp từ file Excel ngân hàng. Rows: mảng DisbursementRow (src/types/disbursementReport.ts).';

CREATE OR REPLACE FUNCTION public.can_use_report_center()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (public.has_module('credit') OR public.has_module('tools'));
$$;

REVOKE ALL ON FUNCTION public.can_use_report_center() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_use_report_center() TO authenticated;

CREATE OR REPLACE FUNCTION public.disbursement_reports_stamp()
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

DROP TRIGGER IF EXISTS trg_disbursement_reports_stamp ON public."DisbursementReports";
CREATE TRIGGER trg_disbursement_reports_stamp
  BEFORE INSERT OR UPDATE ON public."DisbursementReports"
  FOR EACH ROW EXECUTE FUNCTION public.disbursement_reports_stamp();

GRANT SELECT, INSERT, UPDATE, DELETE ON public."DisbursementReports" TO authenticated, service_role;
REVOKE ALL ON public."DisbursementReports" FROM anon;

ALTER TABLE public."DisbursementReports" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disbursement_reports_select" ON public."DisbursementReports";
CREATE POLICY "disbursement_reports_select" ON public."DisbursementReports"
  FOR SELECT TO authenticated
  USING ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "disbursement_reports_insert" ON public."DisbursementReports";
CREATE POLICY "disbursement_reports_insert" ON public."DisbursementReports"
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "disbursement_reports_update" ON public."DisbursementReports";
CREATE POLICY "disbursement_reports_update" ON public."DisbursementReports"
  FOR UPDATE TO authenticated
  USING ((SELECT public.can_use_report_center()))
  WITH CHECK ((SELECT public.can_use_report_center()));

DROP POLICY IF EXISTS "disbursement_reports_delete" ON public."DisbursementReports";
CREATE POLICY "disbursement_reports_delete" ON public."DisbursementReports"
  FOR DELETE TO authenticated
  USING ((SELECT public.can_use_report_center()) AND ("UploadedBy" = (SELECT auth.uid()) OR (SELECT public.is_admin())));

COMMIT;
