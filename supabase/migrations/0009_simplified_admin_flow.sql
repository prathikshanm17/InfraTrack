-- InfraTrack: 0009_simplified_admin_flow.sql
-- Adds verified_at and assigned_at timestamps for single-step admin assignment.

alter table public.complaints
  add column if not exists verified_at timestamptz,
  add column if not exists assigned_at timestamptz;
