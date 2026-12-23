begin;
create table public.docs_leases (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  payload jsonb not null check ((
    jsonb_typeof(payload->'common'->'partyA') = 'object'
    and jsonb_typeof(payload->'specific') = 'object'
    and payload->'part' in ('0'::jsonb, '1'::jsonb)
    and payload->>'template' in ('lease_mb','lease_house','lease_room','lease_warehouse','lease_land')
  ) is true),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
create index docs_leases_owner_idx on public.docs_leases(owner_id, updated_at desc, id);
alter table public.docs_leases enable row level security;
revoke all on public.docs_leases from public, anon, authenticated;
grant select, delete on public.docs_leases to authenticated;
grant insert(id,payload), update(payload,revision) on public.docs_leases to authenticated;
grant all on public.docs_leases to service_role;

create function public.bump_docs_lease() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Phiên bản hồ sơ không hợp lệ';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke execute on function public.bump_docs_lease() from public, anon, authenticated;
create trigger bump_docs_lease before update on public.docs_leases
for each row execute function public.bump_docs_lease();

create policy read_leases on public.docs_leases for select to authenticated using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy insert_leases on public.docs_leases for insert to authenticated with check (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy update_leases on public.docs_leases for update to authenticated
  using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')))
  with check (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy delete_leases on public.docs_leases for delete to authenticated using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
notify pgrst, 'reload schema';
commit;
