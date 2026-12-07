BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.customer_portfolio_classification(customer_ids bigint[])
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
      SELECT 1 FROM public."CreditContracts" h
      WHERE h."CustomerId" = c."Id" AND NOT COALESCE(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
    ) OR EXISTS (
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

COMMIT;
