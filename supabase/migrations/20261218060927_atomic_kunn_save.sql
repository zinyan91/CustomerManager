BEGIN;

CREATE OR REPLACE FUNCTION public.save_kunn_bundle(plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  payload jsonb := plan->'contract';
  target bigint := (payload->>'Id')::bigint;
  saved public."LoanContracts";
  original public."LoanContracts";
  entry jsonb;
  fields text;
  vals text;
  schedule_id bigint;
  schedules jsonb;
BEGIN
  IF target IS NOT NULL THEN
    SELECT * INTO original FROM public."LoanContracts" WHERE "Id" = target FOR UPDATE;
    IF NOT FOUND OR (to_jsonb(original) @> (plan->'previous')) IS NOT TRUE THEN
      RAISE EXCEPTION 'Khế ước đã thay đổi hoặc không còn truy cập được. Tải lại trước khi lưu.' USING ERRCODE = '40001';
    END IF;
    PERFORM 1 FROM public."RepaymentSchedules" WHERE "ContractId" = target ORDER BY "Id" FOR UPDATE;
    IF (SELECT count(*) FROM public."RepaymentSchedules" WHERE "ContractId" = target)
       IS DISTINCT FROM jsonb_array_length(plan->'before') OR EXISTS (
      SELECT 1 FROM jsonb_array_elements(plan->'before') b
      WHERE NOT EXISTS (SELECT 1 FROM public."RepaymentSchedules" s
        WHERE s."ContractId" = target AND s."Id" = (b->>'Id')::bigint AND to_jsonb(s) @> b)
    ) THEN
      RAISE EXCEPTION 'Lịch trả nợ đã thay đổi. Tải lại trước khi lưu.' USING ERRCODE = '40001';
    END IF;
  END IF;

  SELECT string_agg(format('%I',a.attname),', ' ORDER BY a.attnum),
         string_agg(format('v.%I',a.attname),', ' ORDER BY a.attnum)
    INTO fields, vals FROM pg_attribute a
    WHERE a.attrelid = 'public."LoanContracts"'::regclass AND a.attnum > 0 AND NOT a.attisdropped
      AND a.attgenerated = '' AND a.attidentity = '' AND a.attname <> 'Id' AND payload ? a.attname::text;
  IF target IS NULL THEN
    EXECUTE format('INSERT INTO public."LoanContracts" (%s) SELECT %s FROM jsonb_populate_record(NULL::public."LoanContracts",$1) v RETURNING *',fields,vals)
      INTO STRICT saved USING payload;
    IF NOT saved."IsSettled" THEN
      UPDATE public."Customers" SET "ArchivedAt" = NULL WHERE "Id" = saved."CustomerId" AND "ArchivedAt" IS NOT NULL;
    END IF;
  ELSE
    EXECUTE format('UPDATE public."LoanContracts" c SET (%s) = ROW(%s) FROM jsonb_populate_record(NULL::public."LoanContracts",$1) v WHERE c."Id"=$2 RETURNING c.*',fields,vals)
      INTO STRICT saved USING payload,target;
  END IF;

  FOR schedule_id IN SELECT value::bigint FROM jsonb_array_elements_text(plan->'remove') LOOP
    DELETE FROM public."RepaymentSchedules" s WHERE s."Id"=schedule_id AND s."ContractId"=saved."Id"
      AND NOT coalesce(s."IsPaid",false) AND to_jsonb(s)->>'PaymentDate' IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM unnest(ARRAY['ActualPaidAmount','ActualPaidPrincipal','ActualPaidInterest','PrepaidPrincipalAmount']) AS field
        WHERE (to_jsonb(s)->>field)::numeric > 0
      );
    IF NOT FOUND THEN RAISE EXCEPTION 'Không thể xóa kỳ trả nợ đã thu hoặc không thuộc khế ước.'; END IF;
  END LOOP;

  FOR entry IN SELECT value FROM jsonb_array_elements(plan->'changes') LOOP
    schedule_id := (entry->>'Id')::bigint;
    entry := (entry - 'Id') || jsonb_build_object('ContractId',saved."Id");
    SELECT string_agg(format('%I',a.attname),', ' ORDER BY a.attnum),
           string_agg(format('v.%I',a.attname),', ' ORDER BY a.attnum)
      INTO fields, vals FROM pg_attribute a
      WHERE a.attrelid = 'public."RepaymentSchedules"'::regclass AND a.attnum > 0 AND NOT a.attisdropped
        AND a.attgenerated = '' AND a.attidentity = '' AND entry ? a.attname::text;
    IF schedule_id IS NULL THEN
      EXECUTE format('INSERT INTO public."RepaymentSchedules" (%s) SELECT %s FROM jsonb_populate_record(NULL::public."RepaymentSchedules",$1) v RETURNING "Id"',fields,vals)
        INTO STRICT schedule_id USING entry;
    ELSE
      EXECUTE format('UPDATE public."RepaymentSchedules" s SET (%s) = ROW(%s) FROM jsonb_populate_record(NULL::public."RepaymentSchedules",$1) v WHERE s."Id"=$2 AND s."ContractId"=$3 RETURNING s."Id"',fields,vals)
        INTO STRICT schedule_id USING entry,schedule_id,saved."Id";
    END IF;
  END LOOP;

  IF target IS NULL OR saved."LoanAmount" IS DISTINCT FROM original."LoanAmount" THEN
    IF saved."LoanAmount" IS NULL OR saved."LoanAmount" <= 0 OR saved."LoanAmount" IS DISTINCT FROM (
      SELECT sum("PrincipalAmount") FROM public."RepaymentSchedules" WHERE "ContractId" = saved."Id"
    ) THEN
      RAISE EXCEPTION 'Tổng gốc các kỳ không khớp số tiền giải ngân.';
    END IF;
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s."PeriodNumber",s."Id"),'[]'::jsonb)
    INTO schedules FROM public."RepaymentSchedules" s WHERE s."ContractId"=saved."Id";
  RETURN jsonb_build_object('contract',to_jsonb(saved),'schedules',schedules);
END;
$$;
REVOKE ALL ON FUNCTION public.save_kunn_bundle(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_kunn_bundle(jsonb) TO authenticated;

COMMIT;
