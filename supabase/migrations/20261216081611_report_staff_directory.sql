BEGIN;

CREATE FUNCTION app_team.srbo_reports()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT app_team.account_active() AND public.has_module('credit') AND public.is_srbo(); $$;
REVOKE ALL ON FUNCTION app_team.srbo_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_team.srbo_reports() TO authenticated;

CREATE POLICY srbo_team_read ON public."Teams" FOR SELECT TO authenticated
  USING ((SELECT app_team.srbo_reports()));
CREATE POLICY srbo_period_read ON public."KpiPeriods" FOR SELECT TO authenticated
  USING ((SELECT app_team.srbo_reports()));

CREATE OR REPLACE FUNCTION app_team.can_view_kpi_period(p_period uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public."KpiPeriods" p WHERE p."Id"=p_period
  AND (app_team.srbo_reports() OR app_team.can_view_team(p."TeamId"))); $$;

CREATE OR REPLACE FUNCTION app_team.can_lead_kpi_period(p_period uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public."KpiPeriods" p WHERE p."Id"=p_period
  AND (app_team.srbo_reports() OR app_team.can_lead_team(p."TeamId"))); $$;

CREATE FUNCTION app_team.report_staff_directory()
RETURNS TABLE(id uuid, "fullName" text, role text, "employeeCode" text, "rboLevel" smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT r."UserId", r."FullName", r."Role", r."EmployeeCode", r."RboLevel"
  FROM public."UserRoles" r
  WHERE (SELECT app_team.account_active() AND public.has_module('credit') AND public.can_read_department_reports())
    AND r."Role" IN ('master_admin', 'user_admin', 'user');
$$;

CREATE FUNCTION public.report_staff_directory()
RETURNS TABLE(id uuid, "fullName" text, role text, "employeeCode" text, "rboLevel" smallint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT * FROM app_team.report_staff_directory(); $$;

REVOKE ALL ON FUNCTION app_team.report_staff_directory(), public.report_staff_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_team.report_staff_directory(), public.report_staff_directory() TO authenticated;

CREATE POLICY srbo_officers_insert ON public."LoanOfficers" FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_team.srbo_reports()));
CREATE POLICY srbo_officers_update ON public."LoanOfficers" FOR UPDATE TO authenticated
  USING ((SELECT app_team.srbo_reports()))
  WITH CHECK ((SELECT app_team.srbo_reports()));
CREATE POLICY srbo_officers_delete ON public."LoanOfficers" FOR DELETE TO authenticated
  USING ((SELECT app_team.srbo_reports()));

DO $migration$
DECLARE
  fn regprocedure;
  definition text;
  old_guard text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'app_team.team_member_directory(uuid)'::regprocedure,
    'app_team.create_kpi_period(uuid,date)'::regprocedure,
    'app_team.save_kpi_target(uuid,text,uuid,numeric,integer,text)'::regprocedure,
    'app_team.publish_kpi_import(uuid,integer,date,text,text,jsonb)'::regprocedure,
    'app_team.set_kpi_period_status(uuid,text,text)'::regprocedure
  ] LOOP
    old_guard := CASE WHEN fn = 'app_team.team_member_directory(uuid)'::regprocedure
      THEN 'IF NOT app_team.can_lead_team(p_team) THEN' ELSE 'IF NOT app_team.can_manage_teams() THEN' END;
    definition := pg_get_functiondef(fn);
    IF array_length(string_to_array(definition, old_guard), 1) <> 2 THEN
      RAISE EXCEPTION 'Điều kiện quyền đã thay đổi trong %', fn;
    END IF;
    EXECUTE replace(replace(definition, old_guard,
      replace(old_guard, 'IF NOT ', 'IF NOT app_team.srbo_reports() AND NOT ')),
      'Chỉ Master Admin được', 'Chỉ Admin hoặc SRBO được');
  END LOOP;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
COMMIT;
