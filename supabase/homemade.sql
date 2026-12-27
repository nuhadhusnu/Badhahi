-- Homemade section: only approved homemade sellers post there; pre-orders are optional. Run once, after store-new.sql.
create table homemade_sellers (
  user_id uuid primary key references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text check (length(note) <= 500), reason text check (length(reason) <= 300),
  via_store boolean not null default false,
  created_at timestamptz not null default now());
alter table homemade_sellers enable row level security;
revoke all on homemade_sellers from anon, authenticated;
grant select, insert, update, delete on homemade_sellers to authenticated;
create policy see on homemade_sellers for select using (user_id = auth.uid() or is_admin());
create policy admin_add on homemade_sellers for insert with check (is_admin());
create policy admin_change on homemade_sellers for update using (is_admin()) with check (is_admin());
create policy admin_remove on homemade_sellers for delete using (is_admin());

create function apply_homemade(about text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_blocked() or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Not allowed'; end if;
  if length(trim(coalesce(about, ''))) < 3 then raise exception 'Tell us what you make'; end if;
  insert into homemade_sellers (user_id, note) values (auth.uid(), left(trim(about), 500))
  on conflict (user_id) do update set note = excluded.note, status = 'pending', reason = null, created_at = now()
    where homemade_sellers.status = 'rejected';
  if not found then raise exception 'You have already applied'; end if;
end $$;

-- A store applicant can ask for Homemade too; approving the store gives it.
alter table stores add column homemade boolean not null default false;
create function store_homemade(want boolean) returns void language sql security definer set search_path = public as
$$ update stores set homemade = coalesce(want, false) where owner_id = auth.uid() and status = 'pending' $$;
create function grant_store_homemade() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and new.homemade then
    insert into homemade_sellers (user_id, status, via_store) values (new.owner_id, 'approved', true)
    on conflict (user_id) do update set status = 'approved', reason = null, via_store = true where homemade_sellers.status <> 'approved';
  elsif new.status = 'rejected' and old.status = 'approved' then
    delete from homemade_sellers where user_id = new.owner_id and via_store;
  end if;
  return new;
end $$;
create trigger grant_store_homemade after update of status on stores for each row execute function grant_store_homemade();

alter table listings add column homemade boolean not null default false;
alter table listings add column preorder boolean not null default false;
alter table listings add column prep_days int check (prep_days between 1 and 60);
create function keep_homemade() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.homemade then new.preorder = false; new.prep_days = null; return new; end if;
  if new.type <> 'sell' or new.category not in ('Food','Art & crafts','Other') then raise exception 'Not a homemade item'; end if;
  -- Checked when a post enters the section, so orders on existing posts keep working.
  if (tg_op = 'INSERT' or not old.homemade)
     and not exists(select 1 from homemade_sellers where user_id = new.owner_id and status = 'approved') then
    raise exception 'Only homemade sellers can post here'; end if;
  new.condition = null;
  if not new.preorder then new.prep_days = null; end if;
  return new;
end $$;
create trigger keep_homemade before insert or update on listings for each row execute function keep_homemade();
revoke execute on function apply_homemade(text), store_homemade(boolean), grant_store_homemade(), keep_homemade() from public, anon, authenticated;
grant execute on function apply_homemade(text), store_homemade(boolean) to authenticated;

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
    and l.owner_id not in (select user_id from blocked)
    and (not l.homemade or exists(select 1 from homemade_sellers h where h.user_id = l.owner_id and h.status = 'approved'));
