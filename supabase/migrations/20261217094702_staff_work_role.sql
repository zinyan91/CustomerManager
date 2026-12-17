BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."LoanOfficers"
  DROP CONSTRAINT "LoanOfficers_Position_check",
  ADD CONSTRAINT "LoanOfficers_Position_check"
  CHECK ("Position" IN ('controller', 'teller_cashier', 'pfc', 'rbo_staff', 'rbo_specialist', 'srbo'));
COMMIT;
