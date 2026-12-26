-- The poster chooses how long a notice stays. Not chosen: 24 hours (events: until the event day ends).
-- Run once, after notices-blood.sql.
alter table notices add column hours int check (hours between 1 and 720);

create or replace function set_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    if (select count(*) from notice_log where user_id = new.owner_id and at > now() - interval '24 hours') >= 3 then
      raise exception 'You can post up to 3 notices a day'; end if;
    insert into notice_log (user_id) values (new.owner_id);
  end if;
  new.approved = true;
  new.created_at = now();
  -- Times are counted in Maldives time.
  new.expires_at = case when new.kind = 'event' and new.hours is null
    then (new.event_date + 1)::timestamp at time zone 'Indian/Maldives'
    else now() + make_interval(hours => coalesce(new.hours, 24)) end;
  if new.kind = 'event' and new.event_date < (now() at time zone 'Indian/Maldives')::date then
    raise exception 'The event date has passed'; end if;
  return new;
end $$;
