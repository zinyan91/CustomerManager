BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."LoanOfficers"
  ADD COLUMN "RboKpiEnd" date CHECK (extract(day FROM "RboKpiEnd") = 1);
NOTIFY pgrst, 'reload schema';
COMMIT;
