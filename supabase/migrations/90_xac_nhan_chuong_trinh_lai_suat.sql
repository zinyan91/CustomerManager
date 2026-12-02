-- =====================================================================
-- Migration 90: xác nhận đối chiếu chương trình lãi suất ngay trên ứng dụng
-- =====================================================================
-- Trước đây cờ "SourceVerified" chỉ bật được bằng migration. Nay admin nhập công văn mới thành
-- bản nháp (nhân bản kỳ trước, sửa trên màn hình hoặc để trợ lý AI điền), rồi tự bấm xác nhận.
--
-- Quy tắc ở máy chủ (tài khoản đăng nhập; migration và service role không bị chặn):
--   - Chỉ admin bật được cờ (RLS ghi của bảng vốn chỉ cho admin). Bật cờ thì ghi người và lúc xác nhận.
--   - Không hạ cờ về chưa đối chiếu.
--   - Chương trình đã xác nhận: chỉ còn sửa được khoảng hiệu lực (EffectiveFrom, EffectiveTo);
--     không sửa số liệu, không xóa, không thêm/sửa/xóa dòng ở 6 bảng con.
--     Muốn đổi thì nhân bản ra bản nháp mới.
--   - Tạo mới thì luôn là bản nháp.
--
-- Không đụng dữ liệu cũ. Gỡ lại: supabase/rollbacks/90_xac_nhan_chuong_trinh_lai_suat_rollback.sql
-- ÁP DỤNG: TRƯỚC khi deploy mã mới.
-- =====================================================================

BEGIN;

ALTER TABLE public."RatePrograms"
  ADD COLUMN IF NOT EXISTS "VerifiedAt" timestamptz,
  ADD COLUMN IF NOT EXISTS "VerifiedBy" uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS rate_programs_verified_by_idx ON public."RatePrograms" ("VerifiedBy");

COMMENT ON COLUMN public."RatePrograms"."VerifiedAt" IS
  'Lúc admin bấm xác nhận đã đối chiếu văn bản gốc. NULL với bản nạp bằng migration trước 12/2026.';

CREATE OR REPLACE FUNCTION public.rate_program_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  changed boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW."SourceVerified" := false;
    NEW."VerifiedAt" := NULL;
    NEW."VerifiedBy" := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD."SourceVerified" THEN
      RAISE EXCEPTION 'Chương trình % đã xác nhận đối chiếu, không xóa được.', OLD."DocumentNumber";
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."SourceVerified" AND NOT NEW."SourceVerified" THEN
    RAISE EXCEPTION 'Không hạ được cờ đã đối chiếu của chương trình %.', OLD."DocumentNumber";
  END IF;

  IF OLD."SourceVerified" THEN
    changed := (to_jsonb(NEW) - ARRAY['EffectiveFrom', 'EffectiveTo', 'UpdatedAt'])
           IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['EffectiveFrom', 'EffectiveTo', 'UpdatedAt']);
    IF changed THEN
      RAISE EXCEPTION 'Chương trình % đã xác nhận đối chiếu, chỉ sửa được khoảng hiệu lực. Muốn đổi số liệu thì nhân bản ra bản nháp mới.', OLD."DocumentNumber";
    END IF;
    RETURN NEW;
  END IF;

  IF NEW."SourceVerified" THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Chỉ admin xác nhận được chương trình đã đối chiếu.';
    END IF;
    NEW."VerifiedAt" := now();
    NEW."VerifiedBy" := auth.uid();
  ELSE
    NEW."VerifiedAt" := NULL;
    NEW."VerifiedBy" := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rate_program_guard ON public."RatePrograms";
CREATE TRIGGER trg_rate_program_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public."RatePrograms"
  FOR EACH ROW EXECUTE FUNCTION public.rate_program_guard();

CREATE OR REPLACE FUNCTION public.rate_program_child_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  doc text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  SELECT "DocumentNumber" INTO doc FROM public."RatePrograms"
  WHERE "SourceVerified"
    AND "Id" IN (
      CASE WHEN TG_OP <> 'INSERT' THEN OLD."ProgramId" END,
      CASE WHEN TG_OP <> 'DELETE' THEN NEW."ProgramId" END
    )
  LIMIT 1;

  IF doc IS NOT NULL THEN
    RAISE EXCEPTION 'Chương trình % đã xác nhận đối chiếu, không sửa được số liệu. Muốn đổi thì nhân bản ra bản nháp mới.', doc;
  END IF;
  RETURN coalesce(NEW, OLD);
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'RateProgramTiers', 'RateProgramPrepaymentFees', 'RateProgramFbeCodes',
    'DepositRateAuthorities', 'RateProgramFeeOptions', 'RateProgramConditions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_rate_program_child_guard ON public.%I', t);
    EXECUTE format(
      'CREATE TRIGGER trg_rate_program_child_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I '
      'FOR EACH ROW EXECUTE FUNCTION public.rate_program_child_guard()',
      t
    );
  END LOOP;
END $$;

COMMIT;
