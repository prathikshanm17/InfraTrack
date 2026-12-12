-- InfraTrack: seed.sql
-- Seeds 1 admin, 4 workers, 5 citizens, 20 Bengaluru assets, and 25 complaints across all statuses.
-- Demo password for all seeded accounts: DemoPass123!

-- ============================================================================
-- 1. DEMO AUTH USERS (1 admin, 4 workers, 5 citizens)
-- ============================================================================
do $$
declare
  v_pass text := extensions.crypt('DemoPass123!', extensions.gen_salt('bf'));
  v_users jsonb := '[
    {"id":"10000000-0000-0000-0000-000000000001","email":"admin@infratrack.in","name":"Kiran Shetty","phone":"+91 98450 10001","role":"admin"},
    {"id":"20000000-0000-0000-0000-000000000001","email":"manjunath.worker@infratrack.in","name":"Manjunath K","phone":"+91 98450 20001","role":"worker"},
    {"id":"20000000-0000-0000-0000-000000000002","email":"ramesh.worker@infratrack.in","name":"Ramesh Gowda","phone":"+91 98450 20002","role":"worker"},
    {"id":"20000000-0000-0000-0000-000000000003","email":"kavitha.worker@infratrack.in","name":"Kavitha Nair","phone":"+91 98450 20003","role":"worker"},
    {"id":"20000000-0000-0000-0000-000000000004","email":"suresh.worker@infratrack.in","name":"Suresh Babu","phone":"+91 98450 20004","role":"worker"},
    {"id":"30000000-0000-0000-0000-000000000001","email":"ananya.citizen@infratrack.in","name":"Ananya Rao","phone":"+91 98450 30001","role":"citizen"},
    {"id":"30000000-0000-0000-0000-000000000002","email":"rohit.citizen@infratrack.in","name":"Rohit Sharma","phone":"+91 98450 30002","role":"citizen"},
    {"id":"30000000-0000-0000-0000-000000000003","email":"deepa.citizen@infratrack.in","name":"Deepa Menon","phone":"+91 98450 30003","role":"citizen"},
    {"id":"30000000-0000-0000-0000-000000000004","email":"arjun.citizen@infratrack.in","name":"Arjun Hegde","phone":"+91 98450 30004","role":"citizen"},
    {"id":"30000000-0000-0000-0000-000000000005","email":"meera.citizen@infratrack.in","name":"Meera Krishnan","phone":"+91 98450 30005","role":"citizen"}
  ]';
  u jsonb;
begin
  for u in select * from jsonb_array_elements(v_users)
  loop
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
    )
    values (
      (u->>'id')::uuid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      u->>'email',
      v_pass,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u->>'name', 'phone', u->>'phone'),
      now(), now(), '', '', '', ''
    )
    on conflict (id) do nothing;

    update public.profiles
    set role = (u->>'role')::public.user_role,
        full_name = u->>'name',
        phone = u->>'phone'
    where id = (u->>'id')::uuid;
  end loop;
end $$;

-- ============================================================================
-- 2. 20 BENGALURU ASSETS
-- ============================================================================
insert into public.assets (id, code, name, category, ward, condition_score, lat, lng, last_maintained_at)
values
  ('a1000000-0000-0000-0000-000000000001', 'AST-BLR-001', '100 Feet Road Carriageway', 'road', 'Indiranagar (Ward 80)', 64, 12.9784, 77.6408, now() - interval '45 days'),
  ('a1000000-0000-0000-0000-000000000002', 'AST-BLR-002', 'Sony World Flyover Ramp', 'bridge', 'Koramangala (Ward 151)', 72, 12.9352, 77.6245, now() - interval '30 days'),
  ('a1000000-0000-0000-0000-000000000003', 'AST-BLR-003', '8th Cross LED Streetlight Grid', 'streetlight', 'Malleshwaram (Ward 45)', 81, 13.0035, 77.5701, now() - interval '20 days'),
  ('a1000000-0000-0000-0000-000000000004', 'AST-BLR-004', '4th Block Cauvery Main Feeder', 'pipeline', 'Jayanagar (Ward 169)', 58, 12.9299, 77.5838, now() - interval '60 days'),
  ('a1000000-0000-0000-0000-000000000005', 'AST-BLR-005', 'Cubbon Park East Gate Walkway', 'park', 'Shanthala Nagar (Ward 111)', 88, 12.9763, 77.5929, now() - interval '15 days'),
  ('a1000000-0000-0000-0000-000000000006', 'AST-BLR-006', 'Whitefield Primary Health Centre', 'public_building', 'Whitefield (Ward 84)', 79, 12.9698, 77.7499, now() - interval '40 days'),
  ('a1000000-0000-0000-0000-000000000007', 'AST-BLR-007', 'MG Road Metro Underpass', 'road', 'Shivajinagar (Ward 92)', 75, 12.9756, 77.6066, now() - interval '25 days'),
  ('a1000000-0000-0000-0000-000000000008', 'AST-BLR-008', 'Silk Board Pedestrian Overbridge', 'bridge', 'HSR Layout (Ward 174)', 62, 12.9177, 77.6238, now() - interval '70 days'),
  ('a1000000-0000-0000-0000-000000000009', 'AST-BLR-009', '27th Main High-Mast Lamp Cluster', 'streetlight', 'HSR Layout (Ward 174)', 77, 12.9121, 77.6446, now() - interval '18 days'),
  ('a1000000-0000-0000-0000-000000000010', 'AST-BLR-010', 'Lalbagh West Gate Pond Drain', 'pipeline', 'Basavanagudi (Ward 154)', 69, 12.9498, 77.5802, now() - interval '50 days'),
  ('a1000000-0000-0000-0000-000000000011', 'AST-BLR-011', 'Sankey Tank Jogging Track', 'park', 'Sadashivanagar (Ward 35)', 91, 13.0099, 77.5736, now() - interval '10 days'),
  ('a1000000-0000-0000-0000-000000000012', 'AST-BLR-012', 'Yelahanka Ward Office Annexe', 'public_building', 'Yelahanka (Ward 4)', 83, 13.1007, 77.5963, now() - interval '35 days'),
  ('a1000000-0000-0000-0000-000000000013', 'AST-BLR-013', 'Outer Ring Road Service Lane', 'road', 'Marathahalli (Ward 85)', 54, 12.9592, 77.6974, now() - interval '90 days'),
  ('a1000000-0000-0000-0000-000000000014', 'AST-BLR-014', 'Hebbal Flyover Expansion Joint', 'bridge', 'Hebbal (Ward 21)', 66, 13.0358, 77.5970, now() - interval '55 days'),
  ('a1000000-0000-0000-0000-000000000015', 'AST-BLR-015', 'JP Nagar 6th Phase Pole Line', 'streetlight', 'JP Nagar (Ward 178)', 73, 12.9063, 77.5857, now() - interval '22 days'),
  ('a1000000-0000-0000-0000-000000000016', 'AST-BLR-016', 'Ulsoor Lake Feeder Conduit', 'pipeline', 'Ulsoor (Ward 90)', 65, 12.9817, 77.6285, now() - interval '44 days'),
  ('a1000000-0000-0000-0000-000000000017', 'AST-BLR-017', 'Bugle Rock Park Amphitheatre', 'park', 'Basavanagudi (Ward 154)', 84, 12.9429, 77.5714, now() - interval '28 days'),
  ('a1000000-0000-0000-0000-000000000018', 'AST-BLR-018', 'Rajajinagar Public Library', 'public_building', 'Rajajinagar (Ward 99)', 80, 12.9982, 77.5530, now() - interval '33 days'),
  ('a1000000-0000-0000-0000-000000000019', 'AST-BLR-019', 'Bannerghatta Main Road Stretch', 'road', 'BTM Layout (Ward 176)', 60, 12.9166, 77.6001, now() - interval '62 days'),
  ('a1000000-0000-0000-0000-000000000020', 'AST-BLR-020', 'KR Puram Cable-Stayed Approach', 'bridge', 'KR Puram (Ward 52)', 76, 13.0012, 77.6951, now() - interval '41 days')
on conflict (code) do nothing;

-- ============================================================================
-- 3. 25 SAMPLE COMPLAINTS ACROSS ALL STATUSES
-- ============================================================================
insert into public.complaints (
  id, code, citizen_id, asset_id, category, title, description, area,
  lat, lng, status, priority, sla_due_at, assigned_worker_id,
  rejection_reason, work_notes, created_at, updated_at
)
values
  ('c1000000-0000-0000-0000-000000000001', 'INF-2026-0142', '30000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'road', 'Deep pothole near 100ft Road signal', 'Large water-filled pothole blocking the left lane near CMH junction.', 'Indiranagar', 12.9784, 77.6408, 'in_progress', 'critical', now() - interval '4 hours', '20000000-0000-0000-0000-000000000001', null, 'Cold-mix patching in progress.', now() - interval '2 days', now() - interval '2 hours'),
  ('c1000000-0000-0000-0000-000000000002', 'INF-2026-0141', '30000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000003', 'streetlight', 'LED streetlight flickering on 8th Cross', 'Three poles in a row are flickering after 7 PM.', 'Malleshwaram', 13.0035, 77.5701, 'assigned', 'medium', now() + interval '36 hours', '20000000-0000-0000-0000-000000000002', null, null, now() - interval '1 day', now() - interval '6 hours'),
  ('c1000000-0000-0000-0000-000000000003', 'INF-2026-0140', '30000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000004', 'pipeline', 'Water main joint seepage', 'Steady clean water leak pooling near 4th Block bus stop.', 'Jayanagar 4th Block', 12.9299, 77.5838, 'verified', 'high', now() + interval '12 hours', null, null, null, now() - interval '18 hours', now() - interval '5 hours'),
  ('c1000000-0000-0000-0000-000000000004', 'INF-2026-0139', '30000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000002', 'bridge', 'Pedestrian railing loose on flyover ramp', 'Two anchor bolts missing on the west sidewalk.', 'Koramangala', 12.9352, 77.6245, 'pending', 'high', null, null, null, null, now() - interval '8 hours', now() - interval '8 hours'),
  ('c1000000-0000-0000-0000-000000000005', 'INF-2026-0138', '30000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000005', 'park', 'Bench broken near East Gate walkway', 'Wooden slats snapped on two benches.', 'Cubbon Park', 12.9763, 77.5929, 'completed', 'low', now() - interval '12 hours', '20000000-0000-0000-0000-000000000003', null, 'Replaced broken slats and repainted frame.', now() - interval '4 days', now() - interval '10 hours'),
  ('c1000000-0000-0000-0000-000000000006', 'INF-2026-0137', '30000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000006', 'public_building', 'Waiting shed roof leak at PHC', 'Rainwater dripping near entrance ramp.', 'Whitefield', 12.9698, 77.7499, 'closed', 'medium', now() - interval '2 days', '20000000-0000-0000-0000-000000000004', null, 'Sealed corrugated sheet joints.', now() - interval '7 days', now() - interval '2 days'),
  ('c1000000-0000-0000-0000-000000000007', 'INF-2026-0136', '30000000-0000-0000-0000-000000000002', null, 'road', 'Private driveway ramp request', 'Requesting asphalt ramp inside private apartment gate.', 'Indiranagar', 12.9791, 77.6415, 'rejected', 'low', null, null, 'Private property inside gated complex; outside municipal road scope.', null, now() - interval '6 days', now() - interval '5 days'),
  ('c1000000-0000-0000-0000-000000000008', 'INF-2026-0135', '30000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000013', 'road', 'Cratered service lane near Marathahalli bridge', 'Two-wheeler riders swerving due to deep ruts.', 'Marathahalli', 12.9592, 77.6974, 'pending', 'high', null, null, null, null, now() - interval '5 hours', now() - interval '5 hours'),
  ('c1000000-0000-0000-0000-000000000009', 'INF-2026-0134', '30000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000008', 'bridge', 'Loose tactile tiles on Silk Board FOB', 'Pedestrians tripping on lifted tiles.', 'HSR Layout', 12.9177, 77.6238, 'verified', 'medium', now() + interval '48 hours', null, null, null, now() - interval '1 day', now() - interval '12 hours'),
  ('c1000000-0000-0000-0000-000000000010', 'INF-2026-0133', '30000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000009', 'streetlight', 'Dark stretch on 27th Main', 'High-mast pole #14 timer relay tripped.', 'HSR Layout', 12.9121, 77.6446, 'assigned', 'high', now() + interval '24 hours', '20000000-0000-0000-0000-000000000002', null, null, now() - interval '2 days', now() - interval '14 hours'),
  ('c1000000-0000-0000-0000-000000000011', 'INF-2026-0132', '30000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000010', 'pipeline', 'Blocked storm drain grate near Lalbagh West', 'Drain overflowing after light evening rain.', 'Basavanagudi', 12.9498, 77.5802, 'in_progress', 'high', now() + interval '6 hours', '20000000-0000-0000-0000-000000000004', null, 'Desilting crew on site.', now() - interval '2 days', now() - interval '3 hours'),
  ('c1000000-0000-0000-0000-000000000012', 'INF-2026-0131', '30000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000011', 'park', 'Damaged railing along Sankey Tank path', 'Steel post rusted at base near south gate.', 'Sadashivanagar', 13.0099, 77.5736, 'completed', 'medium', now() - interval '1 day', '20000000-0000-0000-0000-000000000003', null, 'Welded replacement base plate.', now() - interval '5 days', now() - interval '18 hours'),
  ('c1000000-0000-0000-0000-000000000013', 'INF-2026-0130', '30000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000012', 'public_building', 'Broken ramp handrail at Yelahanka ward office', 'Handrail loose for senior citizens.', 'Yelahanka', 13.1007, 77.5963, 'closed', 'high', now() - interval '3 days', '20000000-0000-0000-0000-000000000001', null, 'Re-anchored handrail with stainless bolts.', now() - interval '8 days', now() - interval '3 days'),
  ('c1000000-0000-0000-0000-000000000014', 'INF-2026-0129', '30000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000014', 'bridge', 'Noisy expansion joint plate on Hebbal flyover', 'Loose steel plate clanging under heavy trucks.', 'Hebbal', 13.0358, 77.5970, 'assigned', 'critical', now() + interval '10 hours', '20000000-0000-0000-0000-000000000001', null, null, now() - interval '1 day', now() - interval '4 hours'),
  ('c1000000-0000-0000-0000-000000000015', 'INF-2026-0128', '30000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000015', 'streetlight', 'Junction box door open on JP Nagar pole', 'Exposed wiring near school crossing.', 'JP Nagar', 12.9063, 77.5857, 'in_progress', 'critical', now() + interval '4 hours', '20000000-0000-0000-0000-000000000002', null, 'Isolating breaker and replacing latch.', now() - interval '1 day', now() - interval '1 hour'),
  ('c1000000-0000-0000-0000-000000000016', 'INF-2026-0127', '30000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000016', 'pipeline', 'Sunken manhole cover near Ulsoor Lake', 'Cover sits 4 inches below road level.', 'Ulsoor', 12.9817, 77.6285, 'verified', 'high', now() + interval '24 hours', null, null, null, now() - interval '2 days', now() - interval '16 hours'),
  ('c1000000-0000-0000-0000-000000000017', 'INF-2026-0126', '30000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000017', 'park', 'Solar bollard lights out at Bugle Rock', 'Four pathway bollards not charging.', 'Basavanagudi', 12.9429, 77.5714, 'pending', 'low', null, null, null, null, now() - interval '6 hours', now() - interval '6 hours'),
  ('c1000000-0000-0000-0000-000000000018', 'INF-2026-0125', '30000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000018', 'public_building', 'Restroom tap leaking at Rajajinagar Library', 'Continuous water wastage in ground floor washroom.', 'Rajajinagar', 12.9982, 77.5530, 'completed', 'low', now() - interval '2 days', '20000000-0000-0000-0000-000000000004', null, 'Replaced washer and angle valve.', now() - interval '6 days', now() - interval '1 day'),
  ('c1000000-0000-0000-0000-000000000019', 'INF-2026-0124', '30000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000019', 'road', 'Faded zebra crossing near BTM bus stand', 'Pedestrian markings completely worn out.', 'BTM Layout', 12.9166, 77.6001, 'closed', 'medium', now() - interval '5 days', '20000000-0000-0000-0000-000000000001', null, 'Thermoplastic paint re-applied.', now() - interval '12 days', now() - interval '4 days'),
  ('c1000000-0000-0000-0000-000000000020', 'INF-2026-0123', '30000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000020', 'bridge', 'Blocked scupper drain on KR Puram approach', 'Standing water pooling on bridge deck.', 'KR Puram', 13.0012, 77.6951, 'closed', 'high', now() - interval '6 days', '20000000-0000-0000-0000-000000000004', null, 'Cleared debris from deck drains.', now() - interval '14 days', now() - interval '6 days'),
  ('c1000000-0000-0000-0000-000000000021', 'INF-2026-0122', '30000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000007', 'road', 'Slippery tile patch in MG Road underpass', 'Broken floor tiles near east exit stairs.', 'Shivajinagar', 12.9756, 77.6066, 'assigned', 'medium', now() + interval '40 hours', '20000000-0000-0000-0000-000000000003', null, null, now() - interval '2 days', now() - interval '10 hours'),
  ('c1000000-0000-0000-0000-000000000022', 'INF-2026-0121', '30000000-0000-0000-0000-000000000002', null, 'streetlight', 'Tree branch blocking streetlight on 12th Main', 'Foliage casts dark shadow over footpath.', 'Indiranagar', 12.9718, 77.6381, 'pending', 'low', null, null, null, null, now() - interval '4 hours', now() - interval '4 hours'),
  ('c1000000-0000-0000-0000-000000000023', 'INF-2026-0120', '30000000-0000-0000-0000-000000000003', null, 'pipeline', 'Commercial building private borewell overflow', 'Overflow from private compound.', 'Koramangala', 12.9331, 77.6212, 'rejected', 'low', null, null, 'Private borewell overflow; referred to BWSSB private enforcement.', null, now() - interval '9 days', now() - interval '8 days'),
  ('c1000000-0000-0000-0000-000000000024', 'INF-2026-0119', '30000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000001', 'road', 'Missing manhole grating near 12th Main cross', 'Open storm pit edge poses hazard.', 'Indiranagar', 12.9765, 77.6392, 'closed', 'critical', now() - interval '10 days', '20000000-0000-0000-0000-000000000001', null, 'Installed heavy-duty CI grating.', now() - interval '20 days', now() - interval '10 days'),
  ('c1000000-0000-0000-0000-000000000025', 'INF-2026-0118', '30000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000004', 'pipeline', 'Valve chamber cover rattling on 11th Main', 'Loud noise whenever buses pass.', 'Jayanagar', 12.9312, 77.5852, 'closed', 'medium', now() - interval '12 days', '20000000-0000-0000-0000-000000000004', null, 'Inserted rubber gasket and leveled frame.', now() - interval '25 days', now() - interval '12 days')
on conflict (code) do nothing;

-- ============================================================================
-- 4. INITIAL STATUS HISTORY & MAINTENANCE RECORDS
-- ============================================================================
insert into public.status_history (complaint_id, from_status, to_status, changed_by, note)
select c.id, null, c.status, c.citizen_id, 'Seeded initial complaint state.'
from public.complaints c
where not exists (
  select 1 from public.status_history sh where sh.complaint_id = c.id
);

insert into public.maintenance_records (asset_id, complaint_id, worker_id, summary, completed_at)
select c.asset_id, c.id, c.assigned_worker_id, coalesce(c.work_notes, 'Completed repair.'), c.updated_at
from public.complaints c
where c.asset_id is not null
  and c.status in ('completed', 'closed')
  and not exists (
    select 1 from public.maintenance_records mr where mr.complaint_id = c.id
  );
