BEGIN;

CREATE TABLE public."CardDirectory" (
  "CardId" text PRIMARY KEY CHECK ("CardId" ~ '^[0-9A-Za-z_-]{1,15}$'),
  "Cif" text NOT NULL CHECK ("Cif" ~ '^[1-9][0-9]{0,8}$'),
  "CustomerName" text NOT NULL CHECK (length(btrim("CustomerName")) BETWEEN 1 AND 250),
  "ContractNumber" text CHECK ("ContractNumber" ~ '^NAT/[0-9]{4}/[0-9]{1,10}$'),
  "ProductPlan" text NOT NULL CHECK (length("ProductPlan") <= 90),
  "PlasticCode" text NOT NULL CHECK (length("PlasticCode") <= 150),
  "Status" text NOT NULL CHECK (length("Status") <= 100),
  "CreditLimit" numeric CHECK ("CreditLimit" >= 0),
  "PolicyCode" text NOT NULL CHECK (length("PolicyCode") <= 250),
  "IsClosed" boolean NOT NULL DEFAULT false,
  "ImportedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX card_directory_cif_idx ON public."CardDirectory" ("Cif", "CardId");
ALTER TABLE public."CardDirectory" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CardDirectory" FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public."CardDirectory" TO authenticated, service_role;
GRANT UPDATE ("ContractNumber") ON public."CardDirectory" TO authenticated;

CREATE POLICY card_directory_read ON public."CardDirectory" FOR SELECT TO authenticated USING (
  (SELECT public.can_read_department_reports()) OR EXISTS (
    SELECT 1 FROM public."Customers" c WHERE c."OwnerId" = (SELECT auth.uid())
      AND ltrim(btrim(c."CifKh"), '0') = "CardDirectory"."Cif"
  )
);
CREATE POLICY card_directory_number_write ON public."CardDirectory" FOR UPDATE TO authenticated USING (
  (SELECT public.is_admin()) OR EXISTS (
    SELECT 1 FROM public."Customers" c WHERE c."OwnerId" = (SELECT auth.uid())
      AND ltrim(btrim(c."CifKh"), '0') = "CardDirectory"."Cif"
  )
) WITH CHECK (
  (SELECT public.is_admin()) OR EXISTS (
    SELECT 1 FROM public."Customers" c WHERE c."OwnerId" = (SELECT auth.uid())
      AND ltrim(btrim(c."CifKh"), '0') = "CardDirectory"."Cif"
  )
);

CREATE FUNCTION public.import_card_directory(card_rows jsonb, closed_ids text[])
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET lock_timeout = '5s'
AS $$
DECLARE
  saved_count integer;
  new_customer_count integer := 0;
  closed_count integer;
BEGIN
  IF NOT (SELECT public.can_read_department_reports()) THEN
    RAISE EXCEPTION 'Tài khoản không có quyền nhập danh sách thẻ.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(card_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(card_rows) > 10000
     OR cardinality(closed_ids) > 10000 THEN
    RAISE EXCEPTION 'Danh sách thẻ không hợp lệ hoặc vượt 10.000 dòng.' USING ERRCODE = '22023';
  END IF;

  LOCK TABLE public."CardDirectory" IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(card_rows) AS s("cardId" text, cif text)
    JOIN public."CardDirectory" d ON d."CardId"=s."cardId"
    WHERE d."Cif" <> ltrim(btrim(s.cif), '0')
  ) THEN RAISE EXCEPTION 'CARD ID đã thuộc CIF khác. Kiểm tra file trước khi nhập lại.' USING ERRCODE = '22023'; END IF;

  IF (SELECT public.is_admin()) THEN
    LOCK TABLE public."Customers" IN SHARE ROW EXCLUSIVE MODE;
    INSERT INTO public."Customers" ("CifKh", "FullName", "MaritalStatus")
    SELECT min(btrim(s.cif)), min(btrim(s."customerName")), NULL
    FROM jsonb_to_recordset(card_rows) AS s("cardId" text, cif text, "customerName" text)
    WHERE s.cif ~ '^[0-9]{1,9}$' AND length(ltrim(s.cif,'0')) > 0
      AND NOT (s."cardId" = ANY(COALESCE(closed_ids, ARRAY[]::text[])))
      AND NOT EXISTS (SELECT 1 FROM public."CardDirectory" d WHERE d."CardId"=s."cardId" AND d."IsClosed")
      AND NOT EXISTS (
        SELECT 1 FROM public."Customers" c WHERE ltrim(btrim(c."CifKh"), '0') = ltrim(btrim(s.cif), '0')
      )
    GROUP BY ltrim(btrim(s.cif), '0')
    HAVING count(DISTINCT upper(btrim(s."customerName"))) = 1 AND length(min(btrim(s."customerName"))) BETWEEN 1 AND 250;
    GET DIAGNOSTICS new_customer_count = ROW_COUNT;
  END IF;

  INSERT INTO public."CardDirectory" AS existing ("CardId", "Cif", "CustomerName", "ContractNumber", "ProductPlan",
    "PlasticCode", "Status", "CreditLimit", "PolicyCode")
  SELECT s."cardId", ltrim(btrim(s.cif), '0'), btrim(s."customerName"), s."contractNumber",
    COALESCE(s."productPlan", ''), COALESCE(s."plasticCode", ''), COALESCE(s.status, ''), s."creditLimit", COALESCE(s."policyCode", '')
  FROM jsonb_to_recordset(card_rows) AS s("cardId" text,cif text,"customerName" text,"contractNumber" text,
    "productPlan" text,"plasticCode" text,status text,"creditLimit" numeric,"policyCode" text)
  WHERE NOT (s."cardId" = ANY(COALESCE(closed_ids, ARRAY[]::text[])))
  ON CONFLICT ("CardId") DO UPDATE SET
    "CustomerName" = EXCLUDED."CustomerName",
    "ContractNumber" = COALESCE(existing."ContractNumber", EXCLUDED."ContractNumber"),
    "ProductPlan" = EXCLUDED."ProductPlan", "PlasticCode" = EXCLUDED."PlasticCode",
    "Status" = EXCLUDED."Status", "CreditLimit" = EXCLUDED."CreditLimit", "PolicyCode" = EXCLUDED."PolicyCode",
    "ImportedAt" = now()
  WHERE NOT existing."IsClosed";
  GET DIAGNOSTICS saved_count = ROW_COUNT;

  UPDATE public."CardDirectory" SET "IsClosed"=true WHERE "CardId"=ANY(closed_ids) AND NOT "IsClosed";
  GET DIAGNOSTICS closed_count = ROW_COUNT;
  RETURN jsonb_build_object('saved', saved_count, 'newCustomers', new_customer_count, 'closed', closed_count);
END;
$$;

REVOKE ALL ON FUNCTION public.import_card_directory(jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_card_directory(jsonb, text[]) TO authenticated;

COMMIT;
