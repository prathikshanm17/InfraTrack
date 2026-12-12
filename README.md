# InfraTrack: Public Infrastructure Asset Monitoring System

InfraTrack is a municipal infrastructure operations console and citizen issue tracker built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Postgres, Auth, Storage, Realtime, RLS)**, **Leaflet + OpenStreetMap**, **Recharts**, and **Zod**.

---

## Roles & Status Workflow

- **Roles:** `citizen`, `admin`, `worker`
- **Status Flow:** `pending` -> `verified` -> `assigned` -> `in_progress` -> `completed` -> `closed` (plus `rejected` from `pending`/`verified`, and `closed` -> `pending` on citizen reopen)
- **Priorities:** `low`, `medium`, `high`, `critical`
- **Asset Categories:** `road`, `bridge`, `streetlight`, `park`, `pipeline`, `public_building`

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` (your `https://<project-ref>.supabase.co` API URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (your Supabase anon public key)
   - `SUPABASE_SERVICE_ROLE_KEY` *(optional, server-only, for Admin "Create Worker")*
   - `NEXT_PUBLIC_SITE_URL=http://localhost:3000`
3. **Run Supabase SQL Migrations & Seed:**
   See [SETUP.md](SETUP.md) for step-by-step instructions to run:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_functions_triggers.sql`
   - `supabase/migrations/0003_rls.sql`
   - `supabase/migrations/0004_storage.sql`
   - `supabase/seed.sql` (20 Bengaluru assets, 25 complaints across all statuses, 1 admin, 4 workers, 5 citizens)
4. **Start the dev server:**
   ```bash
   npm run dev
   ```

---

## Demo Accounts (`supabase/seed.sql`)

Password for all seeded accounts: **`DemoPass123!`**

| Role | Email |
| :--- | :--- |
| **Admin** | `admin@infratrack.in` |
| **Worker** | `manjunath.worker@infratrack.in` |
| **Citizen** | `ananya.citizen@infratrack.in` |

---

## Google OAuth Configuration

1. In Google Cloud Console, create an **OAuth 2.0 Web Client**.
2. Add your Supabase callback URI as an **Authorized redirect URI**:
   - `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. In **Supabase Dashboard -> Authentication -> Providers -> Google**, enable Google and enter your Client ID and Client Secret.
4. In **Supabase Dashboard -> Authentication -> URL Configuration**, add:
   - `http://localhost:3000/auth/callback` (local)
   - `https://<your-vercel-domain>/auth/callback` (production)

---

## Deploy to Vercel

1. Push this repository to GitHub and import it in [vercel.com](https://vercel.com).
2. Add the environment variables in **Vercel Project Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(optional)*
   - `NEXT_PUBLIC_SITE_URL=https://<your-vercel-domain>`
3. After deploy, update **Supabase -> Authentication -> URL Configuration**:
   - **Site URL:** `https://<your-vercel-domain>`
   - **Redirect URLs:** `https://<your-vercel-domain>/auth/callback`

---

## Key Pages & Screenshots Checklist

- **Public:** Landing (`/`), Issue Map (`/issues`), Public Assets (`/assets`), Track Complaint (`/track`), Login (`/login`), Register (`/register`), Forgot Password (`/forgot-password`)
- **Citizen:** Dashboard (`/citizen`), Report Issue (`/citizen/report`), My Complaints (`/citizen/complaints`), Complaint Detail (`/citizen/complaints/[id]`), Public Assets (`/citizen/assets`), Notifications (`/citizen/notifications`), Profile (`/citizen/profile`)
- **Admin:** Dashboard (`/admin`), Split-Pane Complaints Queue (`/admin/complaints`), Assets CRUD (`/admin/assets`), Workers (`/admin/workers`), Maintenance (`/admin/maintenance`), Analytics (`/admin/analytics`), Audit Log (`/admin/audit-log`), Users (`/admin/users`), Notifications (`/admin/notifications`), Profile (`/admin/profile`)
- **Worker:** My Tasks (`/worker`), Task Detail (`/worker/tasks/[id]`), Completed Work (`/worker/history`), Notifications (`/worker/notifications`), Profile (`/worker/profile`)

---

## Verification Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
