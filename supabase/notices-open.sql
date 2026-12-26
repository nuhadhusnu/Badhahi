-- Notices go live at once and everyone is told. Run once, after community.sql.
drop trigger announce_approved on notices;
drop trigger announce_notice on notices;
update notices set approved = true where not approved;
alter table notices alter column approved set default true;

-- Kept even when a notice is deleted, so deleting and posting again cannot flood everyone.
create table notice_log (user_id uuid not null, at timestamptz not null default now());
alter table notice_log enable row level security;
revoke all on notice_log from anon, authenticated;

create or replace function set_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    if (select count(*) from notice_log where user_id = new.owner_id and at > now() - interval '24 hours') >= 3 then
      raise exception 'You can post up to 3 notices a day'; end if;
    insert into notice_log (user_id) values (new.owner_id);
  end if;
  new.approved = true;
  new.created_at = now();
  -- Blood requests stay 3 days, events until the day is over (Maldives time), lost and found 30 days.
  new.expires_at = case new.kind when 'blood' then now() + interval '3 days'
    when 'event' then (new.event_date + 1)::timestamp at time zone 'Indian/Maldives'
    else now() + interval '30 days' end;
  if new.expires_at <= now() then raise exception 'The event date has passed'; end if;
  return new;
end $$;
create or replace function announce_notice() returns trigger language plpgsql security definer set search_path = public as $$
begin perform send_hook(jsonb_build_object('kind','notice','id', new.id)); return null; end $$;
create trigger announce_notice after insert on notices for each row execute function announce_notice();

-- Everyone but the poster and blocked people: their phones, and their email addresses.
drop function notice_targets(uuid);
create function notice_phones(n uuid) returns table(endpoint text, p256dh text, auth text) language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth from push_subs s join notices x on x.id = n
  where s.user_id <> x.owner_id and s.user_id not in (select b.user_id from blocked b) order by s.endpoint $$;
create function notice_emails(n uuid) returns table(email text) language sql stable security definer set search_path = public as $$
  select u.email::text from auth.users u join profiles p on p.id = u.id join notices x on x.id = n
  where u.email is not null and u.id <> x.owner_id and u.id not in (select b.user_id from blocked b) order by u.created_at $$;
revoke execute on function notice_phones(uuid), notice_emails(uuid) from public, anon, authenticated;
grant execute on function notice_phones(uuid), notice_emails(uuid) to service_role;
