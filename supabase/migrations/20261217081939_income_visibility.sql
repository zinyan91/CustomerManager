CREATE TABLE IF NOT EXISTS public."IncomeVisibility" (
  "UserId" uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  "Hidden" text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public."IncomeVisibility" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."IncomeVisibility" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public."IncomeVisibility" TO authenticated;
GRANT ALL ON public."IncomeVisibility" TO service_role;

CREATE POLICY income_visibility_read ON public."IncomeVisibility"
  FOR SELECT TO authenticated USING ("UserId" = (SELECT auth.uid()));
CREATE POLICY income_visibility_insert ON public."IncomeVisibility"
  FOR INSERT TO authenticated WITH CHECK ("UserId" = (SELECT auth.uid()));
CREATE POLICY income_visibility_update ON public."IncomeVisibility"
  FOR UPDATE TO authenticated USING ("UserId" = (SELECT auth.uid()))
  WITH CHECK ("UserId" = (SELECT auth.uid()));
