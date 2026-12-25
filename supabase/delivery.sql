-- A Sell order ends only when the buyer confirms. Run once, after selling.sql.
alter table threads add column delivered_at timestamptz;
drop policy ask on threads;
create policy ask on threads for insert with check (requester_id = auth.uid() and can_request(listing_id) and request is null
  and pay_method is null and slip is null and paid_at is null and delivered_at is null);
create or replace function reset_payment() returns trigger language plpgsql set search_path = public as $$
begin new.pay_method = null; new.slip = null; new.paid_at = null; new.delivered_at = null; return new; end $$;

create function mark_delivered(t uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update threads th set delivered_at = now() from listings l
    where th.id = t and l.id = th.listing_id and l.type = 'sell' and l.owner_id = auth.uid() and th.request = 'accepted' and th.delivered_at is null;
  if not found then raise exception 'Not allowed'; end if;
end $$;

-- Received: only the buyer, after the seller has marked it delivered.
create or replace function complete_order(t uuid) returns void language plpgsql security definer set search_path = public as $$
declare th threads; item listings;
begin
  select * into th from threads where id = t;
  select * into item from listings where id = th.listing_id for update;
  select * into th from threads where id = t;
  if item.id is null or item.type <> 'sell' or th.request is distinct from 'accepted' or th.delivered_at is null
     or th.requester_id is distinct from auth.uid() then raise exception 'Not allowed'; end if;
  update threads set request = 'completed' where id = t;
  if item.qty = 0 and not exists(select 1 from threads where listing_id = item.id and request in ('pending','accepted')) then
    update listings set status = 'done' where id = item.id; end if;
end $$;

-- After "Delivered" the buyer can no longer cancel; the seller still can, if it never reached them.
-- After the payment is received nobody can cancel.
create or replace function answer(t uuid, act text) returns void language plpgsql security definer set search_path = public as $$
declare th threads; item listings;
begin
  select * into th from threads where id = t;
  select * into item from listings where id = th.listing_id for update;
  select * into th from threads where id = t;
  if act = 'cancel' and th.paid_at is not null then raise exception 'Payment was received, so this order cannot be cancelled'; end if;
  if act = 'accept' and item.owner_id = auth.uid() and th.request = 'pending' then
    update threads set request = 'accepted' where id = t;
  elsif (act = 'decline' and item.owner_id = auth.uid() and th.request = 'pending')
     or (act = 'cancel' and th.requester_id = auth.uid() and th.request in ('pending','accepted') and th.delivered_at is null
         and (item.type = 'sell' or item.status = 'reserved'))
     or (act = 'cancel' and item.type = 'sell' and item.owner_id = auth.uid() and th.request = 'accepted') then
    update threads set request = case act when 'decline' then 'declined' else 'cancelled' end where id = t;
    if item.type = 'sell' then update listings set qty = least(qty + th.qty, 999) where id = item.id;   -- pieces go back on sale
    else update listings set status = 'open', chosen = null where id = item.id; end if;
  else raise exception 'Not allowed'; end if;
end $$;

create or replace view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other, t.request, t.qty,
  t.delivered_at is not null as delivered, t.paid_at is not null as paid
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);

-- Tell the buyer to confirm.
create function send_delivered() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://lmnlenuxmlesrqeclbgw.supabase.co/functions/v1/notify',
    body := jsonb_build_object('thread', new.id, 'request', 'delivered'),
    headers := jsonb_build_object('Content-Type','application/json','x-hook-secret', k.hook_secret)) from push_keys k;
  return null;
end $$;
create trigger send_delivered after update of delivered_at on threads for each row
  when (new.delivered_at is not null and old.delivered_at is null) execute function send_delivered();

-- A post with a paid, unfinished order cannot be deleted by its owner (that would remove the order).
create function keep_paid() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.owner_id and not is_admin()
     and exists(select 1 from threads where listing_id = old.id and request = 'accepted' and paid_at is not null) then
    raise exception 'Finish the paid order before deleting this post'; end if;
  return old;
end $$;
create trigger keep_paid before delete on listings for each row execute function keep_paid();

revoke execute on function mark_delivered(uuid), send_delivered(), keep_paid() from public, anon, authenticated;
grant execute on function mark_delivered(uuid) to authenticated;
