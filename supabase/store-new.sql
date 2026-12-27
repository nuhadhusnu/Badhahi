-- Approved stores may also sell brand new things; everyone else sells used items. Run once, after donors.sql.
create function new_only_store() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.condition = 'Brand new' and not (new.type = 'sell' and coalesce(new.in_store, false)
     and exists(select 1 from stores where owner_id = new.owner_id and status = 'approved')) then
    raise exception 'Only stores can sell brand new items';
  end if;
  return new;
end $$;
revoke execute on function new_only_store() from public, anon, authenticated;
create trigger new_only_store before insert or update of condition, type, in_store on listings for each row execute function new_only_store();
