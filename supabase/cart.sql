-- Add to cart, for Sell posts. Run once, after reserve.sql.
create table cart (user_id uuid not null default auth.uid() references auth.users on delete cascade,
  listing_id uuid not null references listings on delete cascade, created_at timestamptz not null default now(),
  primary key (user_id, listing_id));
alter table cart enable row level security;
revoke all on cart from anon, authenticated;
grant select, insert, delete on cart to authenticated;
create policy own on cart for all using (user_id = auth.uid()) with check (user_id = auth.uid());
