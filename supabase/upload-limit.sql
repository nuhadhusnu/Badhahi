-- A daily limit on file uploads per account, so nobody can fill the storage. Run once, after bilingual.sql.
create function upload_room(b text) returns boolean language sql security definer set search_path = public as $$
  select count(*) < case b when 'photos' then case when is_pro() or is_admin() then 300 else 60 end when 'slips' then 20 else 10 end
  from storage.objects where bucket_id = b and owner_id = auth.uid()::text and created_at > now() - interval '1 day' $$;
revoke execute on function upload_room(text) from public, anon;
grant execute on function upload_room(text) to authenticated;

alter policy upload_photos on storage.objects with check (bucket_id = 'photos' and name ~ '^[0-9a-f-]{36}\.jpg$' and upload_room('photos'));
alter policy slips_add on storage.objects with check (bucket_id = 'slips'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and can_pay(split_part(name,'/',1)::uuid) and upload_room('slips'));
alter policy docs_add on storage.objects with check (bucket_id = 'docs' and upload_room('docs')
  and name ~ ('^' || auth.uid() || '/[0-9a-f-]{36}\.(jpg|pdf)$') and case when is_pro() or is_admin()
    then not exists(select 1 from stores s where s.owner_id = auth.uid() and s.status <> 'rejected')
    else not exists(select 1 from pro_requests r where r.user_id = auth.uid() and r.status = 'pending') end);
