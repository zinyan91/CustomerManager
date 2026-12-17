begin;
create table public.kpi_reconciliation_months (
  team_id uuid not null references public."Teams"("Id"),
  month text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[012])$'),
  labels jsonb not null check (jsonb_typeof(labels) = 'array' and jsonb_array_length(labels) = 54),
  data jsonb not null check (jsonb_typeof(data) = 'array' and jsonb_array_length(data) between 1 and 10000),
  primary key (team_id, month)
);
alter table public.kpi_reconciliation_months enable row level security;
revoke all on public.kpi_reconciliation_months from public, anon, authenticated;
grant select, insert on public.kpi_reconciliation_months to authenticated;
grant update (team_id, month, labels, data) on public.kpi_reconciliation_months to authenticated;
grant select, insert, update on public.kpi_reconciliation_months to service_role;
create policy reconciliation_read on public.kpi_reconciliation_months
  for select to authenticated using (app_team.can_lead_team(team_id));
create policy reconciliation_add on public.kpi_reconciliation_months
  for insert to authenticated with check (app_team.can_lead_team(team_id));
create policy reconciliation_replace on public.kpi_reconciliation_months
  for update to authenticated using (app_team.can_lead_team(team_id)) with check (app_team.can_lead_team(team_id));
notify pgrst, 'reload schema';
commit;
