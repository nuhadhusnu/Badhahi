-- "Sold" on a post: how many pieces buyers have received. Only the total is public, never who bought. Run once, after offers.sql.
create function sold_count(l uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(th.qty), 0)::int from threads th join listings i on i.id = th.listing_id
  where i.id = l and i.type = 'sell' and (i.approved or i.owner_id = auth.uid()) and th.request = 'completed' $$;
revoke execute on function sold_count(uuid) from public;
grant execute on function sold_count(uuid) to anon, authenticated;
