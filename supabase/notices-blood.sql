-- Only blood requests are sent to phones (and email). Run once, after notices-open.sql.
create or replace function announce_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'blood' then perform send_hook(jsonb_build_object('kind','notice','id', new.id)); end if;
  return null;
end $$;
