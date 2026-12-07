BEGIN;

CREATE TABLE public."CustomerDepositReportAccounts" (
  "Period" date NOT NULL REFERENCES public."CustomerDepositReports" ("Period"),
  "CustomerId" integer NOT NULL REFERENCES public."Customers" ("Id") ON DELETE CASCADE,
  "Account" text NOT NULL CHECK (length("Account") BETWEEN 1 AND 40),
  "CoreAccount" text NOT NULL CHECK (length("CoreAccount") BETWEEN 1 AND 40),
  "BalanceVnd" numeric NOT NULL CHECK ("BalanceVnd" > 0),
  "InterestPercent" numeric CHECK ("InterestPercent" BETWEEN 0 AND 100),
  "OpenDate" date,
  "MaturityDate" date,
  PRIMARY KEY ("Period", "Account")
);

CREATE INDEX customer_deposit_report_accounts_customer_period_idx
  ON public."CustomerDepositReportAccounts" ("CustomerId", "Period" DESC, "Account");

ALTER TABLE public."CustomerDepositReportAccounts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CustomerDepositReportAccounts" FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public."CustomerDepositReportAccounts" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public."CustomerDepositReportAccounts" TO service_role;

CREATE POLICY customer_deposit_report_accounts_select ON public."CustomerDepositReportAccounts"
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public."Customers" c WHERE c."Id" = "CustomerDepositReportAccounts"."CustomerId"
  ));

COMMIT;
