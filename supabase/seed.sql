-- InfraTrack: seed.sql
-- DEVELOPMENT ONLY: Non-personal sample Bengaluru infrastructure assets.
-- Never required in production and contains no user accounts, credentials, or personal data.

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
