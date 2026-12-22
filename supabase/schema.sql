create table profiles (id uuid primary key references auth.users on delete cascade, name text not null, island text not null default 'Nolhivaran', landmark text);
create table listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references profiles,
  type text not null check (type in ('give','swap','sell','ask')),
  title text not null, category text not null, condition text, note text, landmark text,
  wants text, price numeric check (price >= 0), ask_tag text, return_by date,
  handover text, photos text[] not null default '{}',
  anonymous boolean not null default false check (not anonymous or type in ('give','ask')),
  status text not null default 'open' check (status in ('open','reserved','done')),
  chosen uuid, done_at timestamptz, created_at timestamptz default now());
create table threads (id uuid primary key default gen_random_uuid(), listing_id uuid not null references listings on delete cascade,
  requester_id uuid not null default auth.uid() references profiles, anonymous boolean not null default false, unique (listing_id, requester_id));
create table messages (id bigint generated always as identity primary key, thread_id uuid not null references threads on delete cascade,
  sender_id uuid not null default auth.uid() references profiles, body text not null check (length(body) between 1 and 1000), created_at timestamptz default now());

create function is_member(t uuid) returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from threads th join listings l on l.id = th.listing_id where th.id = t and auth.uid() in (th.requester_id, l.owner_id)) $$;
create function can_request(l uuid) returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from listings where id = l and status = 'open' and owner_id <> auth.uid()) $$;
create function stamp() returns trigger language plpgsql as
$$ begin new.done_at = case when new.status = 'done' then coalesce(old.done_at, now()) end; return new; end $$;
create trigger stamp before update on listings for each row execute function stamp();
-- the owner, or the person it was reserved for, can close it
create function mark_done(l uuid) returns void language sql security definer set search_path = public as
$$ update listings set status = 'done' where id = l and (owner_id = auth.uid() or (status = 'reserved' and
   exists(select 1 from threads where id = listings.chosen and requester_id = auth.uid()))) $$;

alter table profiles enable row level security;
alter table listings enable row level security;
alter table threads enable row level security;
alter table messages enable row level security;
create policy own on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy own on listings for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy see on threads for select using (requester_id = auth.uid());
create policy ask on threads for insert with check (requester_id = auth.uid() and can_request(listing_id));
create policy send on messages for insert with check (sender_id = auth.uid() and is_member(thread_id));

-- Views never return user ids, so anonymous posts stay anonymous.
create view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine
  from listings l join profiles p on p.id = l.owner_id where l.status <> 'done' or l.done_at > now() - interval '24 hours';
create view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);
create view chat as select id, thread_id, body, created_at, sender_id = auth.uid() as mine from messages where is_member(thread_id);
revoke all on feed, inbox, chat from anon, authenticated;
grant select on feed to anon, authenticated;
grant select on inbox, chat to authenticated;

insert into storage.buckets (id, name, public) values ('photos','photos',true);
create policy upload_photos on storage.objects for insert to authenticated with check (bucket_id = 'photos');
