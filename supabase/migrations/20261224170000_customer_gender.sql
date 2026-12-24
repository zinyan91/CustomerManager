alter table public."Customers"
  add column if not exists "Gender" text check ("Gender" in ('male', 'female')),
  add column if not exists "SpouseGender" text check ("SpouseGender" in ('male', 'female'));
