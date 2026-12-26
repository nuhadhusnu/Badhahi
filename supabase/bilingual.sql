-- An optional second-language title, description and "looking for" on each post. Run once, after sold.sql.
alter table listings add column title_alt text check (char_length(title_alt) <= 100),
  add column note_alt text check (char_length(note_alt) <= 1000),
  add column wants_alt text check (char_length(wants_alt) <= 200);

-- The second language needs approval too, the same as the rest of the post.
create or replace function stamp() returns trigger language plpgsql set search_path = public as $$
begin
  if not is_admin() then
    new.hidden = old.hidden;
    new.approved = old.approved;
    if not is_pro() and (new.type, new.title, new.category, new.condition, new.note, new.landmark, new.wants, new.price,
        new.ask_tag, new.return_by, new.handover, new.photos, new.island, new.title_alt, new.note_alt, new.wants_alt)
      is distinct from (old.type, old.title, old.category, old.condition, old.note, old.landmark, old.wants, old.price,
        old.ask_tag, old.return_by, old.handover, old.photos, old.island, old.title_alt, old.note_alt, old.wants_alt) then
      new.approved = false;
    end if;
  end if;
  new.done_at = case when new.status = 'done' then coalesce(old.done_at, now()) end;
  new.reserved_at = case when new.status = 'reserved' then coalesce(old.reserved_at, now()) end;
  return new;
end $$;

create or replace view feed as select l.id, l.type, l.title, l.category, l.condition, l.note, l.landmark, l.wants, l.price, l.ask_tag, l.return_by, l.handover, l.photos, l.anonymous, l.status, l.created_at,
  case when s.id is not null then s.name when l.anonymous then null else p.name end as owner_name, coalesce(l.owner_id = auth.uid(), false) as mine, l.island, l.qty, s.id as store_id, s.logo as store_logo, l.old_price, l.title_alt, l.note_alt, l.wants_alt
  from listings l join profiles p on p.id = l.owner_id
  left join stores s on l.in_store and s.owner_id = l.owner_id and s.status = 'approved'
  where l.approved and not l.hidden and (l.status <> 'done' or (l.type <> 'sell' and l.done_at > now() - interval '24 hours'))
    and (l.type <> 'sell' or l.qty > 0 or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and (l.status <> 'reserved' or l.type = 'ask' or l.reserved_at > now() - interval '1 hour'
      or exists(select 1 from threads th where th.listing_id = l.id and th.request = 'pending'))
    and l.owner_id not in (select user_id from blocked);

create or replace view inbox as select t.id, t.listing_id, l.title, l.type, l.status, l.owner_id = auth.uid() as i_own,
  case when l.owner_id = auth.uid() then case when t.anonymous then 'Anonymous neighbor' else r.name end
       else case when l.anonymous then 'Anonymous neighbor' else o.name end end as other, t.request, t.qty,
  t.delivered_at is not null as delivered, t.paid_at is not null as paid, l.title_alt
  from threads t join listings l on l.id = t.listing_id join profiles o on o.id = l.owner_id join profiles r on r.id = t.requester_id
  where auth.uid() in (l.owner_id, t.requester_id);
