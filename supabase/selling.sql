-- A bank account is needed to sell, and a store may have its own. Run once, after pro.sql.
alter table pay_accounts add column store boolean not null default false;
drop policy own on pay_accounts;
create policy own on pay_accounts for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and (not store or exists(select 1 from stores s where s.owner_id = auth.uid())));

-- Five of your own, and five for the store.
create or replace function limit_accounts() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from pay_accounts where user_id = new.user_id and store = new.store) >= 5 then raise exception 'You can save up to 5 accounts'; end if;
  return new;
end $$;

-- A new Sell post needs an account: your own, or for a store post the store's.
-- (Named to run after keep_store, which decides whether it is a store post.)
create function need_account() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'sell' and (tg_op = 'INSERT' or old.type <> 'sell')
     and not exists(select 1 from pay_accounts a where a.user_id = new.owner_id and (not a.store or new.in_store)) then
    raise exception 'Add a bank account before you sell'; end if;
  return new;
end $$;
create trigger need_account before insert or update of type on listings for each row execute function need_account();

-- The last account cannot be removed while items are still for sale.
create function keep_account() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.user_id and exists(select 1 from listings l where l.owner_id = old.user_id and l.type = 'sell' and l.status <> 'done' and l.qty > 0
     and not exists(select 1 from pay_accounts a where a.user_id = l.owner_id and (not a.store or l.in_store))) then
    raise exception 'Keep an account while you have items for sale'; end if;
  return old;
end $$;
create trigger keep_account after delete on pay_accounts for each row execute function keep_account();

-- Store orders show the store's accounts if it has any, otherwise the owner's.
create or replace function pay_info(t uuid) returns json language sql security definer set search_path = public as $$
  select json_build_object('seller', l.owner_id = auth.uid(), 'amount', l.price * th.qty, 'request', th.request, 'method', th.pay_method,
    'slip', th.slip, 'paid', th.paid_at is not null,
    'accounts', case when l.owner_id = auth.uid() or th.request = 'accepted' then
      coalesce((select json_agg(json_build_object('bank', a.bank, 'holder', a.holder, 'number', a.number) order by a.created_at)
        from pay_accounts a where a.user_id = l.owner_id
          and a.store = (l.in_store and exists(select 1 from pay_accounts x where x.user_id = l.owner_id and x.store))), '[]'::json) end)
  from threads th join listings l on l.id = th.listing_id
  where th.id = t and l.type = 'sell' and auth.uid() in (l.owner_id, th.requester_id) and (th.request in ('accepted','completed') or th.slip is not null) $$;

revoke execute on function need_account(), keep_account() from public, anon, authenticated;
