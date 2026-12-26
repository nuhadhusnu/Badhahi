-- A Reserve or Buy request nobody answers within 24 hours is cancelled. Run once, after admin-2fa.sql.
alter table threads add column requested_at timestamptz;
update threads set requested_at = now() where request = 'pending';
create function stamp_request() returns trigger language plpgsql set search_path = public as
$$ begin new.requested_at = now(); return new; end $$;
create trigger stamp_request before update of request on threads for each row
  when (new.request = 'pending') execute function stamp_request();

create function expire_requests() returns int language plpgsql security definer set search_path = public as $$
declare r record; th threads; item listings; n int = 0;
begin
  for r in select id, listing_id from threads where request = 'pending' and requested_at < now() - interval '24 hours' loop
    select * into item from listings where id = r.listing_id for update;   -- same lock order as answer()
    select * into th from threads where id = r.id;
    -- The owner may have answered, or the buyer asked again, in the meantime.
    continue when th.request is distinct from 'pending' or th.requested_at >= now() - interval '24 hours';
    update threads set request = 'cancelled' where id = th.id;   -- both sides are notified
    if item.type = 'sell' then update listings set qty = least(qty + th.qty, 999) where id = item.id;
    elsif item.status = 'reserved' and item.chosen = th.id then update listings set status = 'open', chosen = null where id = item.id;
    end if;
    n = n + 1;
  end loop;
  return n;
end $$;
revoke execute on function expire_requests(), stamp_request() from public, anon, authenticated;

-- Check every 15 minutes.
do $$ begin
  if exists(select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('expire-requests', '*/15 * * * *', 'select public.expire_requests()');
  end if;
end $$;
