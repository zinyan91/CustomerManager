BEGIN;

ALTER TABLE public."LoanOfficers"
  ADD COLUMN "UserId" uuid REFERENCES public."UserRoles" ("UserId") ON DELETE SET NULL;

CREATE UNIQUE INDEX loan_officers_linked_user_unique
  ON public."LoanOfficers" ("UserId") WHERE "UserId" IS NOT NULL;

COMMIT;
