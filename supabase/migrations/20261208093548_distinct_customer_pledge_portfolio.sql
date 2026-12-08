BEGIN;

CREATE OR REPLACE FUNCTION public.customer_portfolio_classification_v2(customer_ids bigint[])
RETURNS TABLE ("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "HasPledge" boolean, "DebtGroup" integer, "DebtPeriod" date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH visible AS MATERIALIZED (
    SELECT base.*, ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public.customer_portfolio_classification(customer_ids) base
    JOIN public."Customers" c ON c."Id" = base."CustomerId"
  ), latest AS (
    SELECT "Rows" FROM public."DisbursementReports" ORDER BY "Period" DESC LIMIT 1
  ), active_products AS (
    SELECT ltrim(btrim(row->>'customerCode'), '0') AS cif,
      btrim(regexp_replace(upper(row->>'loanType'), '[_[:space:]]+', ' ', 'g')) AS product
    FROM latest CROSS JOIN LATERAL jsonb_array_elements("Rows") AS row
    WHERE jsonb_typeof(row->'closingBalance') = 'number' AND (row->>'closingBalance')::numeric > 0
  ), report_products AS (
    SELECT cif, bool_or(product = 'TDCN CV CAM CO STK VND') AS pledge,
      bool_or(product <> '' AND product <> 'TDCN CV CAM CO STK VND') AS loan
    FROM active_products GROUP BY cif
  ), scoped_products AS (
    SELECT c.*, coalesce(p.pledge, false) OR EXISTS (
      SELECT 1 FROM public."PledgeLoans" l WHERE l."CustomerId" = c."CustomerId" AND NOT l."IsClosed"
    ) OR coalesce(crm.pledge, false) AS has_pledge,
      coalesce(p.loan, false) OR coalesce(crm.loan, false) AS confirmed_loan
    FROM visible c
    LEFT JOIN report_products p ON c.cif <> '' AND p.cif = c.cif
    LEFT JOIN LATERAL (
      SELECT bool_or(active.method IS NOT DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS pledge,
        bool_or(active.method IS DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS loan
      FROM (
        SELECT l."LoanMethod" AS method FROM public."LoanContracts" l
        WHERE l."CustomerId" = c."CustomerId" AND NOT coalesce(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
        UNION ALL
        SELECT h."LoanMethod" FROM public."CreditContracts" h
        WHERE h."CustomerId" = c."CustomerId" AND NOT coalesce(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
      ) active
    ) crm ON true
  )
  SELECT c."CustomerId", c.confirmed_loan OR (c."HasLoan" AND NOT c.has_pledge),
    c."HasDeposit", c.has_pledge, c."DebtGroup", c."DebtPeriod"
  FROM scoped_products c;
$$;

REVOKE ALL ON FUNCTION public.customer_portfolio_classification_v2(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.customer_portfolio_classification_v2(bigint[]) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
