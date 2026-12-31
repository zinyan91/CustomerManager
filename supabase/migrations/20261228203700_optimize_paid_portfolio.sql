CREATE OR REPLACE VIEW public."ContractPaidPrincipal" WITH (security_invoker=off) AS  WITH paid AS NOT MATERIALIZED (
         SELECT s."ContractId",
            sum(
                CASE
                    WHEN COALESCE(s."ActualPaidPrincipal", 0::numeric) > 0::numeric THEN COALESCE(s."ActualPaidPrincipal", 0::numeric) + COALESCE(s."PrepaidPrincipalAmount", 0::numeric)
                    WHEN COALESCE(s."IsPaid", false) AND COALESCE(s."ActualPaidInterest", 0::numeric) = 0::numeric THEN COALESCE(s."PrincipalAmount", 0::numeric)
                    ELSE COALESCE(s."PrepaidPrincipalAmount", 0::numeric)
                END) AS "PaidPrincipal"
           FROM "RepaymentSchedules" s
          WHERE ( SELECT has_module('credit'::text) AS has_module) AND NOT ( SELECT app_deposits.only_deposits() AS only_deposits)
          GROUP BY s."ContractId" HAVING (SELECT public.is_srbo()) OR (SELECT public.is_admin()) OR public.can_access_contract(max(s."ContractId")::bigint)
        )
 SELECT "ContractId",
    "PaidPrincipal"
   FROM paid p
  WHERE ( SELECT has_module('credit'::text) AS has_module) AND NOT ( SELECT app_deposits.only_deposits() AS only_deposits);
CREATE OR REPLACE FUNCTION public.customer_portfolio_classification(customer_ids bigint[])
 RETURNS TABLE("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "DebtGroup" integer, "DebtPeriod" date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH allow_reports AS MATERIALIZED (
    SELECT (SELECT public.can_read_department_reports()) OR (SELECT public.can_use_workspace_feature('reports')) AS ok
  ), visible AS MATERIALIZED (
    SELECT c."Id", ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public."Customers" c
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND (SELECT public.has_module('credit'))
      AND NOT (SELECT app_deposits.only_deposits())
      AND cardinality(customer_ids) <= 250 AND c."Id" = ANY(customer_ids)
      AND ((SELECT public.can_read_department_reports()) OR c."OwnerId" = (SELECT auth.uid()))
  ), debt_report AS (
    SELECT "Period", "Rows" FROM public."DebtGroupReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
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
    SELECT "Period", "Rows" FROM public."LoanTrackingReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
  ), loan_cifs AS (
    SELECT DISTINCT ltrim(btrim(r->>'customerCode'), '0') AS cif
    FROM loan_report d CROSS JOIN LATERAL jsonb_array_elements(d."Rows") r
    WHERE CASE
      WHEN jsonb_typeof(r->'convertedBalance') = 'number' THEN (r->>'convertedBalance')::numeric
      WHEN jsonb_typeof(r->'balance') = 'number' THEN (r->>'balance')::numeric
      ELSE 0
    END > 0
  ), deposit_report AS (
    SELECT "CustomerCifs" FROM public."CustomerDepositReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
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
    COALESCE(c.cif IN (SELECT unnest("CustomerCifs") FROM deposit_report), false) OR EXISTS (
      SELECT 1 FROM public."SavingsBooks" s WHERE s."CustomerId" = c."Id" AND NOT COALESCE(s."IsClosed", false)
    ),
    d.debt_group, CASE WHEN d.debt_group IS NOT NULL THEN d."Period" END
  FROM visible c
  LEFT JOIN debt d ON c.cif <> '' AND d.cif = c.cif
  LEFT JOIN loan_cifs lc ON c.cif <> '' AND lc.cif = c.cif
  ;
$function$
;
CREATE OR REPLACE FUNCTION public.customer_portfolio_classification_v2(customer_ids bigint[])
 RETURNS TABLE("CustomerId" bigint, "HasLoan" boolean, "HasDeposit" boolean, "HasPledge" boolean, "DebtGroup" integer, "DebtPeriod" date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH allow_reports AS MATERIALIZED (
    SELECT (SELECT public.can_read_department_reports()) OR (SELECT public.can_use_workspace_feature('reports')) AS ok
  ), visible AS MATERIALIZED (
    SELECT base.*, ltrim(btrim(c."CifKh"), '0') AS cif
    FROM public.customer_portfolio_classification(customer_ids) base
    JOIN public."Customers" c ON c."Id" = base."CustomerId"
    WHERE (SELECT public.has_module('credit'))
      AND NOT (SELECT app_deposits.only_deposits())
  ), latest AS (
    SELECT "Rows" FROM public."DisbursementReports"
    WHERE (SELECT ok FROM allow_reports)
    ORDER BY "Period" DESC LIMIT 1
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
    LEFT JOIN (
      SELECT active.cid, bool_or(active.method IS NOT DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS pledge,
        bool_or(active.method IS DISTINCT FROM 'Cầm cố sổ tiết kiệm') AS loan
      FROM (
        SELECT l."CustomerId" AS cid, l."LoanMethod" AS method FROM public."LoanContracts" l
        WHERE NOT coalesce(l."IsSettled", false) AND l."MovedToPledgeLoanId" IS NULL
        UNION ALL
        SELECT h."CustomerId", h."LoanMethod" FROM public."CreditContracts" h
        WHERE NOT coalesce(h."IsClosed", false) AND h."MovedToPledgeLoanId" IS NULL
      ) active
      GROUP BY active.cid
    ) crm ON crm.cid = c."CustomerId"
  )
  SELECT c."CustomerId", c.confirmed_loan OR (c."HasLoan" AND NOT c.has_pledge),
    c."HasDeposit", c.has_pledge, c."DebtGroup", c."DebtPeriod"
  FROM scoped_products c;
$function$
;
