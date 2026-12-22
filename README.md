# Badhahi
1. Supabase: new project, run `supabase/schema.sql`, then `supabase/update.sql`, in SQL Editor.
2. Supabase: Authentication > Sign In / Providers > Phone: enable and add an SMS provider (for testing, add test numbers with fixed codes).
3. GitHub: new repository, upload everything in this folder.
4. Vercel: Import the repository; add the two variables from `env.example` (Supabase Project Settings > API: URL and anon/publishable key); Deploy.

Local: copy `env.example` to `.env.local`, then `npm install && npm run dev`.

## Make yourself admin
Sign in to the app once, then run in SQL Editor (your number, with 960 and no +):
`insert into admins select id from auth.users where phone = '9607XXXXXX';`
Then open Profile > Admin. To unblock someone, delete their row from the `blocked` table.
