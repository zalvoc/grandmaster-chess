# Cloud accounts setup

The chess app remains usable without an account. Local profiles continue to work when the cloud service is not configured.

## 1. Create a free Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Open **Project Settings → API**.
3. Copy the Project URL and the publishable key (or legacy anon key). Never use the `service_role` key in the browser.

## 2. Create the profile table

Open **SQL Editor** in Supabase and run the complete migration:

`supabase/migrations/202612290001_player_profiles.sql`

Row Level Security is enabled. Policies restrict each authenticated user to their own profile row.

## 3. Configure Netlify

Open the Netlify site → **Site configuration → Environment variables** and add:

- `VITE_SUPABASE_URL` — Project URL
- `VITE_SUPABASE_ANON_KEY` — publishable/anon key

Use the same variables for Deploy Previews if you want to test accounts there. Trigger a new deploy after saving the variables.

For local development, copy `.env.example` to `.env.local` and fill in the same values.

## 4. Email confirmation

In Supabase → **Authentication → URL Configuration**, add the deployed Netlify URL to the allowed redirect URLs. Configure the email provider and SMTP settings before inviting public users. If email confirmation is enabled, new users must confirm their email and then sign in.

## What is synced

The current cloud profile stores the player's profile data (ratings, rating history, totals and streak) and achievement progress. Game PGNs/history and settings remain on the device for now. Ratings are client-reported and are not competitive/server-verified; do not use them for prizes or ranked matchmaking yet.

## Security notes

- The browser uses only the Supabase publishable/anon key and a per-user session.
- Never add a Supabase `service_role` key to Netlify client environment variables, Vite code, or Git.
- RLS policies enforce per-user access to profile rows.
- Passwords are handled by Supabase Auth and are never stored by this app.
