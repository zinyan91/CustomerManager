alter table public."Customers" add column if not exists "ProfileVersion" bigint not null default 1;

create or replace function public.bump_customer_profile_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new."ProfileVersion" := old."ProfileVersion" + 1;
  return new;
end;
$$;

revoke execute on function public.bump_customer_profile_version() from public, anon, authenticated;
create or replace trigger bump_customer_profile_version before update on public."Customers"
for each row execute function public.bump_customer_profile_version();
