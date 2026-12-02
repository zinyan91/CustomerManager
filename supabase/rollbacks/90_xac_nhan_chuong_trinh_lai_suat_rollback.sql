-- Rollback Migration 90: bỏ khóa chương trình lãi suất đã xác nhận và hai cột người/lúc xác nhận.
-- Cờ "SourceVerified" giữ nguyên giá trị hiện có.
BEGIN;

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
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_rate_program_guard ON public."RatePrograms";
DROP FUNCTION IF EXISTS public.rate_program_child_guard();
DROP FUNCTION IF EXISTS public.rate_program_guard();
DROP INDEX IF EXISTS public.rate_programs_verified_by_idx;
ALTER TABLE public."RatePrograms" DROP COLUMN IF EXISTS "VerifiedBy", DROP COLUMN IF EXISTS "VerifiedAt";

COMMIT;
