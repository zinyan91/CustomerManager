begin;
create table public.docs_disbursements (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload ? 'common'),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
create index docs_disbursements_owner_idx on public.docs_disbursements(owner_id,updated_at desc,id);
alter table public.docs_disbursements enable row level security;
revoke all on public.docs_disbursements from public, anon, authenticated;
grant select,delete on public.docs_disbursements to authenticated;
grant insert(id,payload),update(payload,revision,updated_at) on public.docs_disbursements to authenticated;
grant all on public.docs_disbursements to service_role;
create policy own_docs_disbursements on public.docs_disbursements for all to authenticated
  using (owner_id=(select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')))
  with check (owner_id=(select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
notify pgrst, 'reload schema';
commit;
