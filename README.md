# Badhahi
1. Supabase: new project, run `supabase/schema.sql`, then `supabase/update.sql`, in SQL Editor.
2. Supabase login setup:
   - Authentication > URL Configuration: set Site URL to your Vercel address and add `https://YOUR-APP.vercel.app/login` to Redirect URLs.
   - Email: keep the Email provider enabled. Add custom SMTP (Authentication > Emails > SMTP Settings), otherwise mail only reaches your own team.
   - Google: in Google Cloud Console create an OAuth client (Web application), use the callback URL shown under Supabase's Google provider, then paste the Client ID and secret into Supabase.
3. GitHub: new repository, upload everything in this folder.
4. Vercel: Import the repository; add the two variables from `env.example` (Supabase Project Settings > API: URL and anon/publishable key); Deploy.

Local: copy `env.example` to `.env.local`, then `npm install && npm run dev`.

Then run `supabase/hide-unavailable.sql` once.

For the admin panel, run `supabase/admin.sql` once.
Then run `supabase/banner-dhivehi.sql`, `supabase/security.sql` `supabase/roles.sql` `supabase/islands.sql` and `supabase/post-island.sql` once.
- `reserve.sql`, then deploy `functions/notify` (without JWT check) and put the notification keys in `push_keys`
- `cart.sql`
- `payment.sql`, then redeploy `functions/notify`
- `stock.sql`, then redeploy `functions/notify`
- `accounts.sql`
- `stores.sql`
- `pro.sql`
- `selling.sql`
- `delivery.sql`
- `offers.sql`
- `sold.sql`
- `bilingual.sql`
- `upload-limit.sql`
- `admin-2fa.sql`
- `expire.sql`
- `community.sql`, then redeploy `functions/notify`
- `notices-open.sql`, then redeploy `functions/notify`. For notice emails add the secrets `BREVO_API_KEY` and `MAIL_FROM`
- `notices-blood.sql`
- `notices-duration.sql`
- `donors.sql`, then redeploy `functions/notify`
- `store-new.sql`
- `homemade.sql`
- `homemade-open.sql`

## Make yourself admin
Sign in to the app once, then run in SQL Editor:
`insert into admins select id from auth.users where email = 'you@example.com';`
Then open Profile > Admin. To unblock someone, delete their row from the `blocked` table.
