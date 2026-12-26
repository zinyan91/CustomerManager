BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."KpiObservations" ADD COLUMN "Forecast" jsonb,
  ADD CONSTRAINT "KpiObservations_Forecast_check" CHECK (
    "Forecast" IS NULL OR ("MetricCode" = 'service_fees' AND jsonb_typeof("Forecast") = 'object')
  );
DO $migration$
DECLARE
  definition text := pg_get_functiondef('app_team.publish_kpi_import(uuid,integer,date,text,text,jsonb)'::regprocedure);
  marker text := '"FeeCounterDigital" numeric';
  before_dedup text := 'IF v_previous."Id" IS NOT NULL AND v_previous."DataAsOf"=p_as_of AND';
  guard text := $guard$
  IF v_previous."Id" IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public."KpiObservations" old_row
    LEFT JOIN jsonb_to_recordset(p_rows) AS incoming("UserId" uuid, "MetricCode" text, "Forecast" jsonb)
      ON incoming."UserId" = old_row."UserId" AND incoming."MetricCode" = old_row."MetricCode"
    WHERE old_row."BatchId" = v_previous."Id"
      AND old_row."Forecast" IS NOT NULL
      AND (incoming."Forecast" IS NULL OR EXISTS (
        SELECT 1 FROM jsonb_each(old_row."Forecast") AS field(k, v)
        WHERE field.v <> 'null'::jsonb AND (
          jsonb_typeof(incoming."Forecast" -> field.k) IS DISTINCT FROM jsonb_typeof(field.v)
          OR btrim(incoming."Forecast" ->> field.k) = ''
        )
      ))
  ) THEN
    RAISE EXCEPTION 'Bản thay thế sẽ làm mất dữ liệu dự báo. Hãy bổ sung các trường đã công bố trên sheet Dự báo KPI.';
  END IF;
  $guard$;
BEGIN
  IF array_length(string_to_array(definition, marker), 1) <> 5
    OR array_length(string_to_array(definition, before_dedup), 1) <> 2 THEN
    RAISE EXCEPTION 'Cấu trúc hàm công bố KPI đã thay đổi.';
  END IF;
  definition := replace(definition, before_dedup, guard || before_dedup);
  EXECUTE replace(definition, marker, marker || ',"Forecast" jsonb');
END;
$migration$;
NOTIFY pgrst, 'reload schema';
COMMIT;
