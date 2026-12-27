-- Homemade and Food become ordinary categories anyone can post in, after agreeing to the rules. Run once, after homemade.sql.
drop trigger grant_store_homemade on stores;
drop trigger keep_homemade on listings;
alter table listings add column agreed boolean not null default false;
update listings set category = case when category = 'Food' then 'Food' else 'Homemade' end, agreed = true, homemade = false where homemade;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when s.id is not null then s.name when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty, s.id as store_id, s.logo as store_logo, l.old_price, l.title_alt, l.note_alt, l.wants_alt,
  case when l.anonymous then null else r.stars end as stars, case when l.anonymous then 0 else r.rated end as rated, not l.anonymous and r.trusted as trusted, l.homemade, l.preorder, l.prep_days
  from listings l join profiles p on p.id = l.owner_id
  left join stores s on l.in_store and s.owner_id = l.owner_id and s.status = 'approved'
  cross join lateral rating_of(l.owner_id) r
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);

create or replace function keep_homemade() returns trigger language plpgsql set search_path = public as $$
begin
  new.homemade = false;
  if new.category not in ('Homemade','Food') or new.type = 'ask' then
    new.agreed = false; new.preorder = false; new.prep_days = null; return new; end if;
  if (tg_op = 'INSERT' or old.category not in ('Homemade','Food') or old.type = 'ask') and not new.agreed then
    raise exception 'Agree to the homemade and food rules first'; end if;
  new.condition = null;
  if new.type <> 'sell' then new.preorder = false; end if;
  if not new.preorder then new.prep_days = null; end if;
  return new;
end $$;
create trigger keep_homemade before insert or update on listings for each row execute function keep_homemade();
revoke execute on function keep_homemade() from public, anon, authenticated;

drop function apply_homemade(text);
drop function store_homemade(boolean);
drop function grant_store_homemade();
drop table homemade_sellers;
alter table stores drop column homemade;
