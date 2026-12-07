BEGIN;

ALTER TABLE public."UserModules"
  ADD COLUMN "DisabledFeatures" text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality("DisabledFeatures") <= 64 AND array_position("DisabledFeatures", NULL::text) IS NULL);

CREATE FUNCTION public.can_use_workspace_feature(feature text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND (
    (SELECT public.can_read_department_reports())
    OR NOT EXISTS (
      SELECT 1 FROM public."UserModules"
      WHERE "UserId" = (SELECT auth.uid()) AND feature = ANY ("DisabledFeatures")
    )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_use_workspace_feature(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_use_workspace_feature(text) TO authenticated, service_role;

CREATE POLICY workspace_reports ON public."DebtGroupReports"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.can_use_workspace_feature('reports')))
  WITH CHECK ((SELECT public.can_use_workspace_feature('reports')));

CREATE POLICY workspace_reports ON public."DisbursementReports"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.can_use_workspace_feature('reports')))
  WITH CHECK ((SELECT public.can_use_workspace_feature('reports')));

CREATE POLICY workspace_reports ON public."BusinessResultSheets"
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.can_use_workspace_feature('reports')))
  WITH CHECK ((SELECT public.can_use_workspace_feature('reports')));

COMMIT;
