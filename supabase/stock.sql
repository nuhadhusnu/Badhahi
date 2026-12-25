-- Quantities for Sell posts; sold-out posts leave the lists. Run once, after payment.sql.
alter table listings add column qty int not null default 1 check (qty between 0 and 999);   -- pieces still for sale
alter table threads add column qty int not null default 1 check (qty between 1 and 999);    -- pieces in this order
alter table threads drop constraint threads_request_check;
alter table threads add constraint threads_request_check check (request in ('pending','accepted','declined','cancelled','completed'));
update listings l set qty = 0 where type = 'sell' and (status = 'done' or (status = 'reserved'
  and exists(select 1 from threads t where t.listing_id = l.id and t.request in ('pending','accepted'))));

-- Only Sell has quantities. Adding stock to a sold-out post puts it back on sale.
create function restock() returns trigger language plpgsql set search_path = public as $$
begin
  if new.type <> 'sell' then new.qty = 1;
  elsif tg_op = 'INSERT' then new.qty = greatest(new.qty, 1);
  elsif old.qty = 0 and new.qty > 0 and new.status <> 'open' then new.status = 'open'; new.chosen = null;
  end if;
  return new;
end $$;
create trigger restock before insert or update on listings for each row execute function restock();

drop function reserve(uuid);
create function reserve(l uuid, n int default 1) returns uuid language plpgsql security definer set search_path = public as $$
declare item listings; t threads;
begin
  select * into item from listings where id = l for update;   -- two people tapping at once: one at a time
  if auth.uid() is null or item.id is null or item.type not in ('give','sell') or not item.approved or item.hidden
     or item.owner_id = auth.uid() or is_blocked() then raise exception 'This post cannot be reserved'; end if;
  if item.status <> 'open' or item.qty < 1 then raise exception 'Someone else got there first'; end if;
  if n is null or n < 1 or n > item.qty then raise exception 'Not that many left'; end if;
  select * into t from threads where listing_id = l and requester_id = auth.uid();
  if t.request = 'declined' then raise exception 'The owner declined your request for this item'; end if;
  if t.request in ('pending','accepted') and item.type = 'sell' then raise exception 'You already have an order for this item'; end if;
  if (select count(*) from threads where requester_id = auth.uid() and request = 'pending') >= 3 then
    raise exception 'You already have 3 requests waiting for an answer'; end if;
  if t.id is null then insert into threads (listing_id, requester_id) values (l, auth.uid()) returning * into t; end if;
  if item.type = 'sell' then
    update listings set qty = qty - n, status = case when qty = n then 'reserved' else status end where id = l;
  else
    update listings set status = 'reserved', chosen = t.id where id = l;
  end if;
  update threads set qty = n, request = 'pending' where id = t.id;
  return t.id;
end $$;

create or replace function answer(t uuid, act text) returns void language plpgsql security definer set search_path = public as $$
declare th threads; item listings;
begin
  select * into th from threads where id = t;
  select * into item from listings where id = th.listing_id for update;
  select * into th from threads where id = t;
  if act = 'accept' and item.owner_id = auth.uid() and th.request = 'pending' then
    update threads set request = 'accepted' where id = t;
  elsif (act = 'decline' and item.owner_id = auth.uid() and th.request = 'pending')
     or (act = 'cancel' and th.requester_id = auth.uid() and th.request in ('pending','accepted')
         and (item.type = 'sell' or item.status = 'reserved'))
     or (act = 'cancel' and item.type = 'sell' and item.owner_id = auth.uid() and th.request = 'accepted') then
    update threads set request = case act when 'decline' then 'declined' else 'cancelled' end where id = t;
    if item.type = 'sell' then update listings set qty = least(qty + th.qty, 999) where id = item.id;   -- pieces go back on sale
    else update listings set status = 'open', chosen = null where id = item.id; end if;
  else raise exception 'Not allowed'; end if;
end $$;

-- Hand-over of one Sell order. The post is Sold once nothing is left and no order is open.
create function complete_order(t uuid) returns void language plpgsql security definer set search_path = public as $$
declare th threads; item listings;
begin
  select * into th from threads where id = t;
  select * into item from listings where id = th.listing_id for update;
  select * into th from threads where id = t;
  if item.type <> 'sell' or th.request <> 'accepted' or th.request is null or auth.uid() not in (item.owner_id, th.requester_id)
    then raise exception 'Not allowed'; end if;
  update threads set request = 'completed' where id = t;
  if item.qty = 0 and not exists(select 1 from threads where listing_id = item.id and request in ('pending','accepted')) then
    update listings set status = 'done' where id = item.id; end if;
end $$;

-- Sell orders are handled one by one, so these rules are only for the other kinds.
create or replace function free_requests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type <> 'sell' then update threads set request = 'declined' where listing_id = new.id and request in ('pending','accepted'); end if;
  return null;
end $$;
create or replace function mark_done(l uuid) returns void language sql security definer set search_path = public as
$$ update listings set status = 'done' where id = l and type <> 'sell' and (owner_id = auth.uid() or (status = 'reserved' and
   exists(select 1 from threads where id = listings.chosen and requester_id = auth.uid() and request is distinct from 'pending'))) $$;
create or replace function can_pay(t uuid) returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from threads th join listings l on l.id = th.listing_id where th.id = t and th.requester_id = auth.uid()
   and th.request = 'accepted' and th.paid_at is null and l.type = 'sell') $$;
create or replace function pay_info(t uuid) returns json language sql security definer set search_path = public as $$
  select json_build_object('seller', l.owner_id = auth.uid(), 'amount', l.price * th.qty, 'request', th.request, 'method', th.pay_method,
    'slip', th.slip, 'paid', th.paid_at is not null,
    'account', case when l.owner_id = auth.uid() or th.request = 'accepted' then
      (select json_build_object('bank', a.bank, 'holder', a.holder, 'number', a.number) from pay_accounts a where a.user_id = l.owner_id) end)
  from threads th join listings l on l.id = th.listing_id
  where th.id = t and l.type = 'sell' and auth.uid() in (l.owner_id, th.requester_id) and (th.request in ('accepted','completed') or th.slip is not null) $$;
create or replace function payment_received(t uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update threads th set paid_at = now() from listings l where th.id = t and l.id = th.listing_id and l.owner_id = auth.uid()
    and l.type = 'sell' and th.request in ('accepted','completed') and th.paid_at is null;
  if not found then raise exception 'Not allowed'; end if;
end $$;

-- Sold posts leave the lists at once; so do sold-out ones once every order has been answered.
create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty
  from listings l join profiles p on p.id = l.owner_id
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);
create or replace view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other, t.request, t.qty
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);

revoke execute on function restock(), reserve(uuid, int), complete_order(uuid) from public, anon, authenticated;
grant execute on function reserve(uuid, int), complete_order(uuid) to authenticated;
