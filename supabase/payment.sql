-- Payment by cash or bank transfer, straight from buyer to seller. Run once, after cart.sql.
create table pay_accounts (user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  bank text not null check (bank in ('BML','MIB','SBI','BOC','MCB')),
  holder text not null check (length(holder) between 1 and 60),
  number text not null check (number ~ '^[0-9]{6,20}$'));
alter table pay_accounts enable row level security;
revoke all on pay_accounts from anon, authenticated;
grant select, insert, update, delete on pay_accounts to authenticated;
create policy own on pay_accounts for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table threads add column pay_method text check (pay_method in ('cash','transfer')), add column slip text, add column paid_at timestamptz;
drop policy ask on threads;
create policy ask on threads for insert with check (requester_id = auth.uid() and can_request(listing_id) and request is null
  and pay_method is null and slip is null and paid_at is null);
-- A new request starts with a clean payment.
create function reset_payment() returns trigger language plpgsql set search_path = public as $$
begin new.pay_method = null; new.slip = null; new.paid_at = null; return new; end $$;
create trigger reset_payment before update of request on threads for each row when (new.request = 'pending') execute function reset_payment();

-- The one buyer whose Buy request the seller accepted.
create function can_pay(t uuid) returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from threads th join listings l on l.id = th.listing_id where th.id = t and th.requester_id = auth.uid()
   and th.request = 'accepted' and th.paid_at is null and l.type = 'sell' and l.status <> 'open') $$;

-- What each side may see. The account number only reaches the seller and the accepted buyer.
create function pay_info(t uuid) returns json language sql security definer set search_path = public as $$
  select json_build_object('seller', l.owner_id = auth.uid(), 'amount', l.price, 'request', th.request, 'method', th.pay_method,
    'slip', th.slip, 'paid', th.paid_at is not null,
    'account', case when l.owner_id = auth.uid() or th.request = 'accepted' then
      (select json_build_object('bank', a.bank, 'holder', a.holder, 'number', a.number) from pay_accounts a where a.user_id = l.owner_id) end)
  from threads th join listings l on l.id = th.listing_id
  where th.id = t and l.type = 'sell' and auth.uid() in (l.owner_id, th.requester_id) and (th.request = 'accepted' or th.slip is not null) $$;

create function set_payment(t uuid, method text, file text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_pay(t) or method not in ('cash','transfer') then raise exception 'Not allowed'; end if;
  if file is not null and (method <> 'transfer' or file !~ ('^' || t || '/[0-9a-f-]{36}\.jpg$')) then raise exception 'Not allowed'; end if;
  update threads set pay_method = method, slip = file where id = t;
end $$;

create function payment_received(t uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update threads th set paid_at = now() from listings l where th.id = t and l.id = th.listing_id and l.owner_id = auth.uid()
    and l.type = 'sell' and th.request = 'accepted' and th.paid_at is null;
  if not found then raise exception 'Not allowed'; end if;
end $$;

-- Slips are private: only the two people in the chat can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('slips','slips',false,3145728,array['image/jpeg']);
create policy slips_add on storage.objects for insert to authenticated with check (bucket_id = 'slips'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and can_pay(split_part(name,'/',1)::uuid));
create policy slips_read on storage.objects for select to authenticated using (bucket_id = 'slips'
  and name ~ '^[0-9a-f-]{36}/' and is_member(split_part(name,'/',1)::uuid));

create function send_pay_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(url := 'https://lmnlenuxmlesrqeclbgw.supabase.co/functions/v1/notify',
    body := jsonb_build_object('thread', new.id, 'request', case when old.paid_at is null and new.paid_at is not null then 'paid' else 'slip' end),
    headers := jsonb_build_object('Content-Type','application/json','x-hook-secret', k.hook_secret)) from push_keys k;
  return null;
end $$;
create trigger send_pay_notice after update of slip, paid_at on threads for each row
  when ((new.slip is not null and new.slip is distinct from old.slip) or (old.paid_at is null and new.paid_at is not null))
  execute function send_pay_notice();

revoke execute on function reset_payment(), send_pay_notice(), can_pay(uuid), pay_info(uuid), set_payment(uuid, text, text), payment_received(uuid) from public, anon, authenticated;
grant execute on function can_pay(uuid), pay_info(uuid), set_payment(uuid, text, text), payment_received(uuid) to authenticated;
