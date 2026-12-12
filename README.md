# InfraTrack: Public Infrastructure Asset Monitoring System

InfraTrack is a municipal infrastructure asset monitoring and issue tracking application. Citizens report public infrastructure problems with site photos and GPS-verified locations, municipal administrators dispatch field workers and review completed repairs, and field workers upload before-and-after repair evidence.

## Roles

- **Citizen:** Registers or signs in, reports issues (5-step flow with immediate photo upload and device GPS / map pin verification), tracks live progress, rates closed repairs, and reopens closed issues within 7 days.
- **Admin:** Reviews new reports, assigns or reassigns field workers with priority and SLA due dates, reviews before-and-after repair photos, closes issues or sends them back for rework, provisions worker accounts, manages municipal assets, and monitors analytics and audit logs.
- **Worker:** Views assigned tasks sorted by overdue SLA first, starts repair work, uploads compressed after photos, records work notes/materials/time spent, and submits repairs for admin review.

## Status Flow

- `pending` -> `assigned` (admin assigns a worker in one step, recording `verified` and `assigned` history rows) or `rejected` (admin, reason required)
- `assigned` -> `assigned` (admin reassigns worker) or `in_progress` (assigned worker starts work)
- `in_progress` -> `completed` (assigned worker marks as fixed with at least 1 after photo and work note)
- `completed` -> `closed` (admin closes after reviewing after photos) or `in_progress` (admin sends back with a required reason)
- `closed` -> `pending` (citizen reopens within 7 days with a reason)

## Tech Stack

- **Framework:** Next.js 15 (App Router, Server Actions, Route Handlers, Middleware)
- **Language & Validation:** TypeScript, Zod
- **Styling:** Tailwind CSS, Lucide icons, custom civic-utility tokens (`styles/tokens.css`)
- **Backend & Database:** Supabase (Postgres, Auth, Private Storage, Row Level Security, Realtime)
- **Maps & Charts:** Leaflet + OpenStreetMap (Nominatim geocoding), Recharts
- **Testing:** Vitest, React Testing Library, Playwright

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in the variables in `.env.local` (never commit `.env.local`):

- `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase public anon key
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only service role key (required for Admin worker provisioning and password resets; never expose to the browser)
- `NEXT_PUBLIC_SITE_URL`: `http://localhost:3000` locally, or your production HTTPS URL

### 3. Run Database Migrations in Order

Open **Supabase Dashboard → SQL Editor** and execute each file in `supabase/migrations/` in exact numerical order:

1. `0001_schema.sql`
2. `0002_functions_triggers.sql`
3. `0003_rls.sql`
4. `0004_storage.sql` (creates the private `complaint-photos` bucket with 5 MB limit and image MIME restrictions)
5. `0005_location_trust.sql`
6. `0006_report_flow_v2.sql`
7. `0007_worker_location_v3.sql`
8. `0008_status_flow_v2.sql`
9. `0009_simplified_admin_flow.sql`
10. `0010_ratings_per_closure.sql`

*(Optional, development only)* Run `supabase/seed.sql` to populate 20 non-personal sample infrastructure assets. It is never required in production.

### 4. Enable Google Sign-In (Optional)

1. In **Supabase Dashboard → Authentication → Providers → Google**, enable the provider and add your Google OAuth Client ID and Client Secret.
2. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` (or your Vercel URL) and add `/auth/callback` to **Redirect URLs**.

### 5. Create Your First Admin Account

All public signups default to the `citizen` role. To promote your first admin:

1. Register a user at `/register` (or create a confirmed user in **Supabase Dashboard → Authentication → Users**).
2. Run this SQL in **Supabase Dashboard → SQL Editor**:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'your-admin@example.com'
);
```

Workers can then be created directly from `/admin/workers`.

### 6. Start Development Server & Run Checks

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

## Deploying to Vercel

1. Push the repository to GitHub (verify `.env.local` is not tracked).
2. Import the repository in **Vercel → Add New Project** (`vercel.json` pins serverless functions to `bom1`).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL` in **Vercel → Project Settings → Environment Variables**.
4. After deployment, update **Supabase → Authentication → URL Configuration** with your `https://<your-app>.vercel.app` Site URL and `https://<your-app>.vercel.app/auth/callback` Redirect URL. See [DEPLOY.md](DEPLOY.md) for rollback and post-deploy verification steps.
