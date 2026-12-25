-- More than one bank account per seller. Run once, after stock.sql.
alter table pay_accounts drop constraint pay_accounts_pkey;
alter table pay_accounts add column id uuid primary key default gen_random_uuid(), add column created_at timestamptz not null default now();
create index pay_accounts_user on pay_accounts (user_id);
create function limit_accounts() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from pay_accounts where user_id = new.user_id) >= 5 then raise exception 'You can save up to 5 accounts'; end if;
  return new;
end $$;
create trigger limit_accounts before insert on pay_accounts for each row execute function limit_accounts();
revoke execute on function limit_accounts() from public, anon, authenticated;

create or replace function pay_info(t uuid) returns json language sql security definer set search_path = public as $$
  select json_build_object('seller', l.owner_id = auth.uid(), 'amount', l.price * th.qty, 'request', th.request, 'method', th.pay_method,
    'slip', th.slip, 'paid', th.paid_at is not null,
    'accounts', case when l.owner_id = auth.uid() or th.request = 'accepted' then
      coalesce((select json_agg(json_build_object('bank', a.bank, 'holder', a.holder, 'number', a.number) order by a.created_at)
        from pay_accounts a where a.user_id = l.owner_id), '[]'::json) end)
  from threads th join listings l on l.id = th.listing_id
  where th.id = t and l.type = 'sell' and auth.uid() in (l.owner_id, th.requester_id) and (th.request in ('accepted','completed') or th.slip is not null) $$;
