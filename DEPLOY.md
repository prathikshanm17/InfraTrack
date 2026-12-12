# InfraTrack Deployment Guide

This guide covers deploying InfraTrack to Vercel, configuring Supabase authentication redirect URLs, running database migrations, redeploying, and rolling back.

## 1. Run Database Migrations in Supabase

Before deploying or testing the updated application, apply all migrations in `supabase/migrations/` in order inside the **Supabase Dashboard -> SQL Editor**:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_functions_triggers.sql`
3. `supabase/migrations/0003_rls.sql`
4. `supabase/migrations/0004_storage.sql`
5. `supabase/migrations/0005_location_trust.sql` (adds `location_source`, `location_status`, `captured_at`, `exif_lat`, `exif_lng`, `location_confidence_reason`, `ip_region_flag`, and location indexes)

To verify `0005_location_trust.sql`, run:

```sql
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'complaints'
  and column_name in (
    'location_source',
    'captured_at',
    'location_status',
    'exif_lat',
    'exif_lng',
    'location_confidence_reason',
    'ip_region_flag'
  );
```

## 2. Vercel Project Setup

1. Push the repository to GitHub.
2. In the Vercel dashboard, click **Add New... -> Project** and import your GitHub repository.
3. Keep the framework preset as **Next.js**.
4. Vercel reads `vercel.json` automatically and deploys Serverless Functions to `bom1` (Mumbai, India).
5. Add the environment variables below under **Project Settings -> Environment Variables** for **Production** (and **Preview** if desired).

### Required Environment Variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (e.g. `https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service role key (server-only, never expose with `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SITE_URL` | Your production URL without a trailing slash (e.g. `https://infratrack.vercel.app`) |

6. Click **Deploy**.

## 3. Configure Supabase Auth URLs After Deploy

Once Vercel assigns your production domain (for example `https://infratrack.vercel.app`), update **Supabase Dashboard -> Authentication -> URL Configuration**:

1. **Site URL**:
   - `https://infratrack.vercel.app`
2. **Redirect URLs** (add all that apply):
   - `https://infratrack.vercel.app/auth/callback`
   - `https://infratrack.vercel.app/**`
   - `http://localhost:3000/auth/callback` (keep for local development)

If Google Sign-In is enabled:

1. Open **Google Cloud Console -> APIs & Services -> Credentials -> OAuth 2.0 Client IDs**.
2. Ensure **Authorized redirect URIs** contains your Supabase callback URL:
   - `https://<project-ref>.supabase.co/auth/v1/callback`
3. Ensure **Authorized JavaScript origins** includes:
   - `https://infratrack.vercel.app`
   - `http://localhost:3000`

## 4. Redeploying

- **Automatic:** Pushing to `main` (or `master`) runs `.github/workflows/ci.yml` and triggers a new Vercel production deployment.
- **Manual:** In Vercel, open **Deployments**, click the menu (`...`) on the latest deployment, and choose **Redeploy** (use **Redeploy** without build cache if environment variables changed).

## 5. Rolling Back

1. Open **Vercel -> Project -> Deployments**.
2. Find the last known-good **Production** deployment.
3. Click the menu (`...`) and select **Instant Rollback** (or **Promote to Production**).
4. If a database migration caused an issue, inspect and revert the specific SQL change manually in Supabase SQL Editor before promoting the previous deployment.

## 6. Post-Deploy Mobile Verification (HTTPS)

GPS (`navigator.geolocation`) and rear camera capture require a secure HTTPS origin:

1. Open `https://infratrack.vercel.app/citizen/report` on a phone.
2. Allow precise location when prompted and verify the accuracy circle and reverse-geocoded address appear.
3. Capture or attach a photo, submit the report, and inspect the complaint in `/admin/complaints` to confirm the **Location confidence** badge, accuracy circle, and EXIF pin (if present in the photo).
