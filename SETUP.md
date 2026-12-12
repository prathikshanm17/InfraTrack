# InfraTrack Supabase Database Setup Guide

Follow these steps in order to set up your Supabase database, authentication triggers, Row Level Security (RLS), private photo storage, and Bengaluru sample data.

---

## Step 1: Create a Supabase Project
1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New project**, pick an organization, enter a project name (e.g. `infratrack`), set a strong database password, and choose a region.
3. Wait ~1 minute for the project to finish provisioning.

---

## Step 2: Copy Your API Keys into `.env.local`
1. In your Supabase Dashboard, open **Project Settings → API** (or **Connect**).
2. Copy `.env.example` to `.env.local` in the project root:
   ```powershell
   Copy-Item .env.example .env.local
   ```
3. Fill in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` = **Project URL**
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = **anon public** key
   - `SUPABASE_SERVICE_ROLE_KEY` = **service_role** key *(optional, only needed if an Admin creates new Worker accounts from the UI; never expose this key to the browser)*

---

## Step 3: Run the SQL Migrations in Order
In your Supabase Dashboard, click **SQL Editor → New query** and run each file **one by one** in exact numerical order:

1. **`supabase/migrations/0001_schema.sql`**
   - Creates the enums (`user_role`, `complaint_status`, `complaint_priority`, `asset_category`), all 10 tables (`profiles`, `assets`, `complaints`, `complaint_photos`, `status_history`, `assignments`, `maintenance_records`, `notifications`, `ratings`, `audit_log`), foreign keys, and indexes.
   - Click **Run** and confirm `Success. No rows returned`.

2. **`supabase/migrations/0002_functions_triggers.sql`**
   - Creates `is_admin()`, `updated_at` triggers, `prevent_non_admin_role_change()`, and `handle_new_user()` (supports both email signup and Google OAuth).
   - Click **Run**.

3. **`supabase/migrations/0003_rls.sql`**
   - Enables Row Level Security on all tables and creates role-scoped policies for citizens, workers, and admins.
   - Click **Run**.

4. **`supabase/migrations/0004_storage.sql`**
   - Creates the private `complaint-photos` bucket (5 MB limit, JPG/PNG/WebP/GIF only) and storage access policies.
   - Click **Run**.

5. **`supabase/migrations/0005_location_trust.sql`** through **`0010_ratings_per_closure.sql`**
   - Run each numbered migration file in order (`0005` -> `0006` -> `0007` -> `0008` -> `0009` -> `0010`).

6. **`supabase/seed.sql`** *(Optional, development only)*
   - Inserts 20 non-personal sample Bengaluru infrastructure assets. Not required in production.

---

## Step 4: Create Your First Admin Account
New signups always default to `citizen`. To create your first `admin`:

1. Register an account at `/register` (or create a confirmed user in **Supabase Dashboard → Authentication → Users**).
2. Run this in **Supabase Dashboard → SQL Editor**:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'your-admin@example.com'
   );
   ```

---

## Step 5: Optional — Enable Google Sign-In
1. In Supabase Dashboard, go to **Authentication → Providers → Google** and toggle it **On**.
2. Paste your Google OAuth **Client ID** and **Client Secret** from Google Cloud Console.
3. Under **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and your Vercel URL `/auth/callback`) to **Redirect URLs**.
