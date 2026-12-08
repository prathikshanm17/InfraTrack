-- InfraTrack: Seed Categories and YES/NO Questions
-- Idempotent: safe to re-run without duplicating categories or questions.

insert into public.categories (name, slug, icon, description)
values
  (
    'Roads',
    'roads',
    'Route',
    'Report potholes, road markings, waterlogging, and repair delays.'
  ),
  (
    'Streetlights',
    'streetlights',
    'Lightbulb',
    'Monitor nighttime lighting coverage and faulty streetlight repairs.'
  ),
  (
    'Drinking Water',
    'drinking-water',
    'Droplets',
    'Track water supply regularity, clarity, pressure, and pipeline leaks.'
  ),
  (
    'Drainage',
    'drainage',
    'Waves',
    'Report drain blockages, rain overflow, and routine drain cleaning.'
  ),
  (
    'Garbage Collection',
    'garbage-collection',
    'Trash2',
    'Check pickup regularity, public bin availability, and waste segregation.'
  ),
  (
    'Public Parks',
    'public-parks',
    'Trees',
    'Evaluate park cleanliness, play equipment/seating, and safety lighting.'
  )
on conflict (slug) do update
set
  name = excluded.name,
  icon = excluded.icon,
  description = excluded.description;

-- Seed YES/NO questions per category
with seed_questions (category_slug, sort_order, text) as (
  values
    -- Roads
    ('roads', 1, 'Are roads free of potholes?'),
    ('roads', 2, 'Are road markings/signs visible?'),
    ('roads', 3, 'Is waterlogging absent after rain?'),
    ('roads', 4, 'Are repairs done on time?'),

    -- Streetlights
    ('streetlights', 1, 'Are streetlights working at night?'),
    ('streetlights', 2, 'Is the lighting sufficient?'),
    ('streetlights', 3, 'Are faulty lights repaired quickly?'),
    ('streetlights', 4, 'Are streetlight poles and wiring in safe condition?'),

    -- Drinking Water
    ('drinking-water', 1, 'Is water supplied regularly?'),
    ('drinking-water', 2, 'Is the water clear and odorless?'),
    ('drinking-water', 3, 'Is the pressure adequate?'),
    ('drinking-water', 4, 'Are leaks absent?'),

    -- Drainage
    ('drainage', 1, 'Are drains free of blockage?'),
    ('drainage', 2, 'Is there no overflow during rain?'),
    ('drainage', 3, 'Are drains cleaned regularly?'),
    ('drainage', 4, 'Are drain covers intact and properly fitted?'),

    -- Garbage Collection
    ('garbage-collection', 1, 'Is garbage collected regularly?'),
    ('garbage-collection', 2, 'Are public bins available and not overflowing?'),
    ('garbage-collection', 3, 'Is waste segregation followed?'),
    ('garbage-collection', 4, 'Are collection timings consistent and reliable?'),

    -- Public Parks
    ('public-parks', 1, 'Are parks clean?'),
    ('public-parks', 2, 'Is play equipment/seating in good condition?'),
    ('public-parks', 3, 'Are parks well lit and safe?'),
    ('public-parks', 4, 'Is greenery and landscaping well maintained?')
)
insert into public.questions (category_id, text, is_active, sort_order)
select
  c.id,
  sq.text,
  true,
  sq.sort_order
from seed_questions sq
join public.categories c on c.slug = sq.category_slug
where not exists (
  select 1
  from public.questions q
  where q.category_id = c.id
    and q.text = sq.text
);
