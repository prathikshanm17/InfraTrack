# Database Schema Requests (For DB Teammate)

This file tracks tables, columns, and RPCs expected by the InfraTrack application layer (`/lib/data/*.ts`). Application code does not modify `/supabase/migrations` directly.

## Phase 3: Auth & Profiles
- **`profiles`**: `id` (`uuid` PK -> `auth.users.id`), `full_name` (`text`), `phone` (`text | null`), `role` (`user_role`: `'citizen' | 'admin' | 'worker'`), `created_at`, `updated_at`.
- **Triggers**: `handle_new_user()` sets `role = 'citizen'`; `prevent_non_admin_role_change()` blocks non-admin role updates.

## Phase 4: Assets, Complaints, Photos, History, Notifications & Ratings
- **`assets`**: `id` (`uuid` PK), `code` (`text` unique), `name` (`text`), `category` (`asset_category`), `ward` (`text`), `condition_score` (`int` 0–100), `lat` (`double precision`), `lng` (`double precision`), `last_maintained_at` (`timestamptz | null`), `created_at`, `updated_at`.
- **`complaints`**: `id` (`uuid` PK), `code` (`text` unique), `citizen_id` (`uuid`), `asset_id` (`uuid | null`), `category` (`asset_category`), `title` (`text`), `description` (`text`), `area` (`text`), `lat` (`double precision`), `lng` (`double precision`), `status` (`complaint_status`), `priority` (`complaint_priority`), `sla_due_at` (`timestamptz | null`), `assigned_worker_id` (`uuid | null`), `rejection_reason` (`text | null`), `internal_note` (`text | null`), `work_notes` (`text | null`), `created_at`, `updated_at`.
- **`complaint_photos`**: `id`, `complaint_id`, `storage_path`, `kind` (`'report' | 'before' | 'after'`), `uploaded_by`, `created_at`.
- **`status_history`**: `id`, `complaint_id`, `from_status`, `to_status`, `changed_by`, `note`, `created_at`.
- **`notifications`**: `id`, `user_id`, `title`, `body`, `href`, `is_read`, `created_at`.
- **`ratings`**: `id`, `complaint_id` (unique), `citizen_id`, `score`, `comment`, `created_at`.
- **Storage Bucket**: Private bucket `complaint-photos` (5 MB limit, `image/jpeg`, `image/png`, `image/webp`, `image/gif`).

## Phase 5: Admin Assignments, Maintenance & Audit Log
- **`assignments`**: `id` (`uuid` PK), `complaint_id` (`uuid` -> `complaints.id`), `worker_id` (`uuid` -> `profiles.id`), `assigned_by` (`uuid` -> `profiles.id`), `assigned_at` (`timestamptz`).
- **`maintenance_records`**: `id` (`uuid` PK), `asset_id` (`uuid` -> `assets.id`), `complaint_id` (`uuid | null` -> `complaints.id`), `worker_id` (`uuid | null` -> `profiles.id`), `summary` (`text`), `completed_at` (`timestamptz`).
- **`audit_log`**: `id` (`uuid` PK), `actor_id` (`uuid` -> `profiles.id`), `action` (`text`), `entity_type` (`text`), `entity_id` (`text`), `details` (`jsonb | null`), `created_at` (`timestamptz`).
