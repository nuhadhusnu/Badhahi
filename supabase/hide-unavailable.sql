-- Run once, after update.sql
alter table listings add column reserved_at timestamptz;
update listings set reserved_at = now() where status = 'reserved';
create or replace function stamp() returns trigger language plpgsql as $$
begin
  new.done_at = case when new.status = 'done' then coalesce(old.done_at, now()) end;
  new.reserved_at = case when new.status = 'reserved' then coalesce(old.reserved_at, now()) end;
  return new;
end $$;

-- Unavailable items leave the lists after 1 hour. Requests (ask) are not affected.
create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island
  from listings l join profiles p on p.id = l.owner_id
  where (l.status <> 'done' or l.done_at > now() - interval '24 hours')
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour')
    and l.owner_id not in (select user_id from blocked);
