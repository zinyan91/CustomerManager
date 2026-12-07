BEGIN;

ALTER TABLE public."LoanOfficers"
  ADD COLUMN "EmployeeCode" text CHECK ("EmployeeCode" ~ '^[0-9A-Za-z_-]{1,32}$'),
  ADD COLUMN "Position" text CHECK ("Position" IN ('controller', 'teller_cashier', 'pfc'));

CREATE UNIQUE INDEX loan_officers_employee_code_unique
  ON public."LoanOfficers" (lower("EmployeeCode")) WHERE "EmployeeCode" IS NOT NULL;

COMMIT;
