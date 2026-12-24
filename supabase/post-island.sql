-- A post can be on a different island from its owner's. Run once, after islands.sql.
create or replace function set_island() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.island = coalesce((select name from islands where name = new.island),
    (select i.name from profiles p join islands i on i.name = p.island where p.id = new.owner_id));
  return new;
end $$;
