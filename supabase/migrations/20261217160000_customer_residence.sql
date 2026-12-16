alter table public."Customers"
  add column if not exists "BirthDate" date,
  add column if not exists "TemporaryAddress" text,
  add column if not exists "SpouseBirthDate" date,
  add column if not exists "SpouseIdCardIssueDate" date,
  add column if not exists "SpouseIdCardIssuePlace" text,
  add column if not exists "SpouseTemporaryAddress" text;
