-- =====================================================================
-- Migration 86: Bảng SystemSecrets lưu bí mật hệ thống một chiều phía máy chủ
-- =====================================================================
-- Lưu khóa bí mật (như gemini_api_key). Bật RLS và thu hồi toàn bộ quyền
-- của PUBLIC / anon / authenticated để trình duyệt không bao giờ đọc được;
-- chỉ Edge Function dùng service_role đọc và ghi.
-- Rollback: supabase/rollbacks/86_system_secrets_rollback.sql
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."SystemSecrets" (
  "Key"       text PRIMARY KEY,
  "Value"     text NOT NULL,
  "UpdatedAt" timestamptz NOT NULL DEFAULT now(),
  "UpdatedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

COMMENT ON TABLE public."SystemSecrets" IS
  'Bí mật cấu hình phía máy chủ; khóa kín khỏi anon và authenticated, chỉ service_role đọc/ghi qua Edge Function.';

REVOKE ALL ON public."SystemSecrets" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."SystemSecrets" TO service_role;

ALTER TABLE public."SystemSecrets" ENABLE ROW LEVEL SECURITY;

COMMIT;
