BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."LoanOfficers"
  ADD COLUMN "StaffLevel" smallint,
  ADD COLUMN "UseAccountLevel" boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT "LoanOfficers_StaffLevel_check" CHECK (
    "StaffLevel" IS NULL OR (
      "Position" IS NOT NULL AND (
        ("Position" IN ('rbo_staff', 'rbo_specialist') AND "StaffLevel" BETWEEN 1 AND 6)
        OR ("Position" = 'pfc' AND "StaffLevel" BETWEEN 1 AND 3)
      )
    )
  );
NOTIFY pgrst, 'reload schema';
COMMIT;
