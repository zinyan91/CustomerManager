alter table public."CreditContracts"
  add column "InitialApprovalEndDate" date,
  add column "ApprovalExtensions" jsonb not null default '[]'::jsonb;

create function public.validate_credit_approval_extension()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  history jsonb := new."ApprovalExtensions";
  prev jsonb := '[]'::jsonb;
  entry jsonb;
  initial date := new."InitialApprovalEndDate";
  reviewed date;
  until_date date;
  today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if tg_op = 'UPDATE' then
    prev := old."ApprovalExtensions";
    if prev <> '[]'::jsonb and initial is distinct from old."InitialApprovalEndDate" then
      raise exception 'Không được đổi hạn phê duyệt ban đầu sau khi gia hạn.';
    end if;
  end if;
  if initial is null and history = '[]'::jsonb and prev = history then return new; end if;
  if initial is null or new."ContractStartDate" is null or new."ContractEndDate" is null
     or initial not between new."ContractStartDate" and new."ContractEndDate" then
    raise exception 'Hạn phê duyệt ban đầu phải nằm trong thời hạn HĐTD.';
  end if;
  if jsonb_typeof(history) <> 'array' then raise exception 'Lịch sử gia hạn không hợp lệ.'; end if;
  if history is distinct from prev then
    if tg_op <> 'UPDATE' or jsonb_array_length(history) <> jsonb_array_length(prev) + 1
       or (history - (-1)) <> prev then
      raise exception 'Lịch sử gia hạn đã thay đổi. Hãy tải lại HĐTD.';
    end if;
    if old."InitialApprovalEndDate" is not null and old."InitialApprovalEndDate" <> initial then
      raise exception 'Hạn phê duyệt đã thay đổi. Hãy tải lại HĐTD.';
    end if;
    if new."IsClosed" or new."ContractEndDate" < today_vn or exists (
      select 1 from public."CreditContracts" c where c."RenewsCreditContractId" = new."Id" and not coalesce(c."IsClosed", false)
    ) then raise exception 'Không thể gia hạn HĐTD đã đóng, hết hiệu lực hoặc đã tái tục.'; end if;
    entry := history -> -1;
    if jsonb_typeof(entry) <> 'object' or coalesce(entry->>'kind','') not in ('existing','amendment')
       or jsonb_typeof(entry->'documentNo') is distinct from 'string'
       or (entry->>'kind' = 'amendment' and btrim(entry->>'documentNo') = '')
       or coalesce(entry->>'reviewedOn','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or coalesce(entry->>'until','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Thông tin gia hạn không hợp lệ.';
    end if;
    reviewed := (entry->>'reviewedOn')::date;
    until_date := (entry->>'until')::date;
    if reviewed < coalesce((prev-> -1 ->> 'reviewedOn')::date, new."ContractStartDate")
       or reviewed > today_vn or until_date < reviewed
       or until_date <= coalesce((prev-> -1 ->> 'until')::date, initial) then
      raise exception 'Kiểm tra ngày tái đánh giá và hạn phê duyệt mới.';
    end if;
  end if;
  if (history-> -1 ->> 'until')::date > new."ContractEndDate"
     or (history-> 0 ->> 'reviewedOn')::date < new."ContractStartDate" then
    raise exception 'Thời gian gia hạn phải nằm trong thời hạn HĐTD.';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_credit_approval_extension() from public, anon, authenticated;
create trigger validate_credit_approval_extension
before insert or update of "InitialApprovalEndDate", "ApprovalExtensions", "ContractStartDate", "ContractEndDate"
on public."CreditContracts" for each row execute function public.validate_credit_approval_extension();
