BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public."LoanContracts"
  ADD COLUMN IF NOT EXISTS "PrincipalRepaymentStartDate" date;

NOTIFY pgrst, 'reload schema';
COMMIT;
