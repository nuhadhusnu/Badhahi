-- Saved posts (the heart) and price drops. Run once, after delivery.sql.
create table favourites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  listing_id uuid not null references listings on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id));
alter table favourites enable row level security;
revoke all on favourites from anon, authenticated;
grant select, insert, delete on favourites to authenticated;
create policy own on favourites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- old_price is only ever set here, from a real earlier price. A rise clears it.
alter table listings add column old_price numeric;
create function price_drop() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.old_price = null;
  elsif new.price < old.price then new.old_price = coalesce(old.old_price, old.price);
  elsif new.price is distinct from old.price then new.old_price = null;
  else new.old_price = old.old_price; end if;
  return new;
end $$;
create trigger price_drop before insert or update on listings for each row execute function price_drop();
revoke execute on function price_drop() from public, anon, authenticated;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when s.id is not null then s.name when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty, s.id as store_id, s.logo as store_logo, l.old_price
  from listings l join profiles p on p.id = l.owner_id
  left join stores s on l.in_store and s.owner_id = l.owner_id and s.status = 'approved'
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);
