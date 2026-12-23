begin;
create table public.docs_card_dossiers (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  payload jsonb not null check ((
    jsonb_typeof(payload->'common'->'partyA') = 'object'
    and jsonb_typeof(payload->'specific') = 'object'
    and payload->'part' in ('0'::jsonb, '1'::jsonb, '2'::jsonb, '3'::jsonb)
    and payload->>'template' = 'cc_danh_muc'
    and jsonb_typeof(payload->'common'->'creditCard') = 'object'
  ) is true),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
create index docs_card_dossiers_owner_idx on public.docs_card_dossiers(owner_id, updated_at desc, id);
alter table public.docs_card_dossiers enable row level security;
revoke all on public.docs_card_dossiers from public, anon, authenticated;
grant select, delete on public.docs_card_dossiers to authenticated;
grant insert(id,payload), update(payload,revision) on public.docs_card_dossiers to authenticated;
grant all on public.docs_card_dossiers to service_role;

create function public.bump_docs_card_dossier() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Phiên bản hồ sơ không hợp lệ';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke execute on function public.bump_docs_card_dossier() from public, anon, authenticated;
create trigger bump_docs_card_dossier before update on public.docs_card_dossiers
for each row execute function public.bump_docs_card_dossier();

create policy read_card_dossiers on public.docs_card_dossiers for select to authenticated using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy insert_card_dossiers on public.docs_card_dossiers for insert to authenticated with check (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy update_card_dossiers on public.docs_card_dossiers for update to authenticated
  using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')))
  with check (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
create policy delete_card_dossiers on public.docs_card_dossiers for delete to authenticated using (owner_id = (select auth.uid()) and (select public.has_module('credit')) and (select public.can_use_workspace_feature('templates')));
notify pgrst, 'reload schema';
commit;
