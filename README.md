# InfraTrack – Public Infrastructure Asset Monitoring System

InfraTrack is a citizen-to-authority infrastructure monitoring platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Postgres, Auth, Storage, RLS)**, **Recharts**, **react-hook-form**, and **Zod**.

Citizens register, log in, and report neighborhood infrastructure conditions across **Roads**, **Streetlights**, **Drinking Water**, **Drainage**, **Garbage Collection**, and **Public Parks** using structured **YES/NO** checks and optional photos. Administrators analyze problem rates, track hotspot areas, update resolution statuses, manage questions, and export filtered CSV reports.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Server Actions, Middleware) + TypeScript
- **Styling:** Tailwind CSS (`#123456`, `#1672b8`, `#0d4f83` blue palette)
- **Database, Auth & Storage:** Supabase (Postgres, Supabase Auth via `@supabase/ssr`, Row Level Security, private `feedback-photos` bucket)
- **Charts:** Recharts
- **Forms & Validation:** `react-hook-form` + `zod`
- **Tests:** Vitest + React Testing Library

---

## Project Structure

```text
├── app/
│   ├── admin/                # Protected admin dashboard, questions, users & actions
│   ├── auth/                 # Auth server actions & PKCE callback route
│   ├── feedback/             # Protected citizen YES/NO feedback form & action
│   ├── login/                # Login page
│   ├── my-feedback/          # Citizen submission history & status tracker
│   ├── register/             # Citizen registration page
│   ├── error.tsx             # Global error boundary
│   ├── globals.css           # Tailwind & brand color variables
│   ├── layout.tsx            # Root layout + Sonner toaster
│   ├── not-found.tsx         # Branded 404 page
│   └── page.tsx              # Public home page with category cards
├── components/
│   ├── admin/                # AdminNav, AdminCharts, FeedbackTable, QuestionsManager, UsersTable
│   ├── auth/                 # LoginForm, RegisterForm
│   ├── feedback/             # FeedbackForm
│   ├── CategoryIcon.tsx
│   ├── Footer.tsx
│   ├── Navbar.tsx
│   └── NavbarServer.tsx
├── lib/
│   ├── constants/            # Status badges, area suggestions, upload limits
│   ├── supabase/             # client.ts, server.ts, middleware.ts, auth.ts, admin.ts, storage.ts
│   ├── validations/          # auth.ts, feedback.ts, admin.ts (Zod schemas)
│   └── utils.ts
├── supabase/
│   └── migrations/
│       ├── 0001_initial_schema.sql
│       └── 0002_seed_categories_and_questions.sql
├── tests/                    # Vitest tests for registration, feedback & middleware
├── middleware.ts             # Cookie session refresh & route protection
├── .env.example
└── vitest.config.ts
```

---

## Setup Instructions

### 1. Prerequisites
- **Node.js 20 LTS** (or newer) and `npm`
- A **Supabase** account ([supabase.com](https://supabase.com))

Install dependencies:
```bash
npm install
```

---

### 2. Create a Supabase Project & Configure Environment Variables

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In your Supabase Dashboard, navigate to **Project Settings → API** and copy:
   - **Project URL**
   - **anon public** API key
3. Copy `.env.example` to `.env.local` in the project root:
   ```bash
   cp .env.example .env.local
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*
4. Fill in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   > Never expose `service_role` keys to the browser or commit `.env.local`.

---

### 3. Run SQL Migrations & Seed Data

Open **Supabase Dashboard → SQL Editor → New query** and run the two migration files **in order**:

1. Run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql)
   - Creates `profiles`, `categories`, `questions`, `feedback`, and `feedback_answers`.
   - Adds indexes on `feedback(category_id, area, created_at, status)` and a daily unique constraint enforcing at most 1 feedback per citizen, per category, per area, per UTC day.
   - Creates `handle_new_user()` trigger (auto-provisions `'citizen'` profiles on signup), `prevent_non_admin_role_change()`, and `is_admin()`.
   - Enables Row Level Security (RLS) on all tables and creates the private `feedback-photos` Storage bucket (5 MB limit, images only) with storage RLS policies.
   - Creates dashboard analytics views and admin-only RPC functions.

2. Run [`supabase/migrations/0002_seed_categories_and_questions.sql`](supabase/migrations/0002_seed_categories_and_questions.sql)
   - Seeds the 6 categories and 24 default YES/NO questions.

3. *(Optional for local testing)* Under **Authentication → Providers → Email**, you can temporarily disable **Confirm email** if you want newly registered users to be signed in immediately without clicking an email link.

---

### 4. Create the First Admin User

Admin roles can **never** be assigned from client code or signup metadata. To promote your first admin:

1. Register a normal account through `/register` on the website.
2. Run this snippet in **Supabase Dashboard → SQL Editor** (replace the email with your registered account's email):

```sql
update public.profiles
set role = 'admin'
from auth.users
where public.profiles.id = auth.users.id
  and auth.users.email = 'your-admin-email@example.com';
```

3. Sign out and sign back in; you will be redirected to `/admin` and see the **Dashboard** link in the navbar.

---

### 5. Run Locally & Execute Tests

Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

Available verification scripts:
```bash
npm run typecheck   # TypeScript check
npm run lint        # ESLint check
npm test            # Vitest suite (registration, feedback, admin middleware)
npm run build       # Production build check
```

---

### 6. Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [vercel.com](https://vercel.com).
3. In Vercel **Project Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy the project.
5. In **Supabase Dashboard → Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (e.g. `https://infratrack.vercel.app`).
   - Add `https://infratrack.vercel.app/auth/callback` under **Redirect URLs**.
