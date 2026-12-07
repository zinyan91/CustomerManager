BEGIN;

CREATE TABLE public."CustomerDepositReports" (
  "Period" date PRIMARY KEY,
  "CustomerCifs" text[] NOT NULL CHECK (
    cardinality("CustomerCifs") <= 100000 AND array_position("CustomerCifs", NULL::text) IS NULL
  )
);

ALTER TABLE public."CustomerDepositReports" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CustomerDepositReports" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public."CustomerDepositReports" TO authenticated, service_role;

CREATE POLICY customer_deposit_report_select ON public."CustomerDepositReports"
  FOR SELECT TO authenticated USING ((SELECT public.can_read_department_reports()));
CREATE POLICY customer_deposit_report_insert ON public."CustomerDepositReports"
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_read_department_reports()));
CREATE POLICY customer_deposit_report_update ON public."CustomerDepositReports"
  FOR UPDATE TO authenticated USING ((SELECT public.can_read_department_reports()))
  WITH CHECK ((SELECT public.can_read_department_reports()));

CREATE FUNCTION public.filter_customer_deposit_report()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  NEW."CustomerCifs" := ARRAY(
    SELECT DISTINCT ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public."Customers" c
    WHERE ltrim(btrim(c."CifKh"), '0') = ANY(NEW."CustomerCifs")
    ORDER BY cif
  );
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.filter_customer_deposit_report() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER filter_customer_deposit_report
  BEFORE INSERT OR UPDATE ON public."CustomerDepositReports"
  FOR EACH ROW EXECUTE FUNCTION public.filter_customer_deposit_report();

CREATE FUNCTION public.customer_portfolio_classification(customer_ids bigint[])
RETURNS TABLE ("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "DebtGroup" integer, "DebtPeriod" date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH visible AS MATERIALIZED (
    SELECT c."Id", ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public."Customers" c
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND cardinality(customer_ids) <= 250 AND c."Id" = ANY(customer_ids)
      AND ((SELECT public.can_read_department_reports()) OR c."OwnerId" = (SELECT auth.uid()))
  ), debt_report AS (
    SELECT "Period", "Rows" FROM public."DebtGroupReports" ORDER BY "Period" DESC LIMIT 1
  ), debt AS (
    SELECT ltrim(btrim(r->>'customerCode'), '0') AS cif, d."Period",
      max(CASE
        WHEN r->>'cicGroup' ~ '^[1-5]$' THEN (r->>'cicGroup')::integer
        WHEN r->>'selfGroup' ~ '^[1-5]$' THEN (r->>'selfGroup')::integer
      END) AS debt_group,
      sum(CASE WHEN jsonb_typeof(r->'totalDebt') = 'number' THEN (r->>'totalDebt')::numeric ELSE 0 END) AS balance
    FROM debt_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    GROUP BY 1, 2
  ), loan_report AS (
    SELECT "Period", "Rows" FROM public."LoanTrackingReports" ORDER BY "Period" DESC LIMIT 1
  ), loan_cifs AS (
    SELECT DISTINCT ltrim(btrim(r->>'customerCode'), '0') AS cif
    FROM loan_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    WHERE CASE
      WHEN jsonb_typeof(r->'convertedBalance') = 'number' THEN (r->>'convertedBalance')::numeric
      WHEN jsonb_typeof(r->'balance') = 'number' THEN (r->>'balance')::numeric
      ELSE 0
    END > 0
  ), deposit_report AS (
    SELECT "CustomerCifs" FROM public."CustomerDepositReports" ORDER BY "Period" DESC LIMIT 1
  )
  SELECT c."Id"::bigint,
    COALESCE(d.balance > 0, false) OR lc.cif IS NOT NULL OR EXISTS (
      SELECT 1 FROM public."LoanContracts" l
      WHERE l."CustomerId" = c."Id" AND NOT COALESCE(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
    ) OR EXISTS (
      SELECT 1 FROM public."PledgeLoans" l WHERE l."CustomerId" = c."Id" AND NOT l."IsClosed"
    ),
    COALESCE(c.cif = ANY(dr."CustomerCifs"), false) OR EXISTS (
      SELECT 1 FROM public."SavingsBooks" s WHERE s."CustomerId" = c."Id" AND NOT COALESCE(s."IsClosed", false)
    ),
    d.debt_group, CASE WHEN d.debt_group IS NOT NULL THEN d."Period" END
  FROM visible c
  LEFT JOIN debt d ON c.cif <> '' AND d.cif = c.cif
  LEFT JOIN loan_cifs lc ON c.cif <> '' AND lc.cif = c.cif
  LEFT JOIN deposit_report dr ON true;
$$;

REVOKE ALL ON FUNCTION public.customer_portfolio_classification(bigint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_portfolio_classification(bigint[]) TO authenticated;

COMMIT;
