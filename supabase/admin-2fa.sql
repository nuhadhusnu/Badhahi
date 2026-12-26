-- Two-step verification for admins. Run once, after upload-limit.sql.
-- Once an admin has set up an authenticator app, a sign-in without its code has no admin powers.
create function mfa_ok() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2'
  or not exists(select 1 from auth.mfa_factors where user_id = auth.uid() and status::text = 'verified') $$;

-- Whether this account is an admin at all, so the app can ask for the code.
create function is_admin_member() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from admins where user_id = auth.uid()) $$;

create or replace function is_admin() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from admins where user_id = auth.uid()) and mfa_ok() $$;
create or replace function is_owner() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from admins where user_id = auth.uid() and is_owner) and mfa_ok() $$;

revoke execute on function mfa_ok(), is_admin_member() from public, anon;
grant execute on function is_admin_member() to authenticated;
