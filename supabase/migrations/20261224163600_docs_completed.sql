begin;
create table public.docs_completed (
  owner_id uuid not null default auth.uid() references auth.users(id),
  source_key text not null check (length(source_key) between 1 and 200),
  label text not null,
  customer text not null,
  cif text not null,
  completed_at timestamptz not null default now(),
  pdf text not null check (left(pdf,7)='JVBERi0' and octet_length(decode(pdf,'base64')) > 64),
  primary key(owner_id,source_key)
);
create index docs_completed_by_date on public.docs_completed(owner_id,completed_at desc,source_key);
alter table public.docs_completed enable row level security;
revoke all on public.docs_completed from public,anon,authenticated;
grant select,insert(source_key,label,customer,cif,pdf) on public.docs_completed to authenticated;
grant all on public.docs_completed to service_role;
create policy read_completed on public.docs_completed for select to authenticated using (
  owner_id=(select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates'))
);
create policy finish_document on public.docs_completed for insert to authenticated with check (
  owner_id=(select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates'))
);
notify pgrst,'reload schema';
commit;
