ALTER TABLE public."Customers"
  ADD COLUMN "ManagerCif" text CHECK ("ManagerCif" IS NULL OR "ManagerCif" ~ '^[0-9]{1,9}$');

CREATE TABLE public."LoanTrackingKunnLinks" (
  "Period" date NOT NULL REFERENCES public."LoanTrackingReports" ("Period") ON DELETE CASCADE,
  "UnitCode" text NOT NULL,
  "Account" text NOT NULL,
  "CustomerCode" text NOT NULL,
  "KunnId" bigint NOT NULL REFERENCES public."LoanContracts" ("Id") ON DELETE CASCADE,
  PRIMARY KEY ("Period", "UnitCode", "Account"),
  UNIQUE ("Period", "KunnId")
);

CREATE INDEX loan_tracking_kunn_links_kunn_idx ON public."LoanTrackingKunnLinks" ("KunnId");

REVOKE ALL ON public."LoanTrackingKunnLinks" FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public."LoanTrackingKunnLinks" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."LoanTrackingKunnLinks" TO service_role;
ALTER TABLE public."LoanTrackingKunnLinks" ENABLE ROW LEVEL SECURITY;

CREATE POLICY department_tracking_kunn_read ON public."LoanTrackingKunnLinks"
  FOR SELECT TO authenticated USING ((SELECT public.can_read_department_reports()));
