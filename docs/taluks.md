# InfraTrack Taluk Boundaries

InfraTrack serves six taluks in Bengaluru Urban and Bengaluru Rural districts:

1. **Yelahanka** (`yelahanka`) — OpenStreetMap `relation/14934841`
2. **Doddaballapura** (`doddaballapura`) — OpenStreetMap `relation/4458925`
3. **Devanahalli** (`devanahalli`) — OpenStreetMap `relation/16742307`
4. **Anekal** (`anekal`) — OpenStreetMap `relation/17455936`
5. **Hoskote** (`hoskote`) — OpenStreetMap `relation/4458926`
6. **Nelamangala** (`nelamangala`) — OpenStreetMap `relation/4458929`

## Source & Verification

- **Source:** OpenStreetMap administrative boundaries via Nominatim (`polygon_geojson=1`, `polygon_threshold=0.002`)
- **Fetched & Verified:** `2026-12-20`
- **Static GeoJSON File:** `lib/constants/taluk-boundaries.json`
- **Verification Points:** Each polygon was verified with `@turf/boolean-point-in-polygon` against a known coordinate inside its taluk headquarters and confirmed to exclude out-of-area points.

## Post-Migration SQL Snippets (Run in Supabase SQL Editor)

### 1. Promote Existing Admin to Super Admin

Replace `YOUR_ADMIN_EMAIL` with your admin email:

```sql
update public.profiles
set is_super_admin = true,
    taluk_id = null
where id = (
  select id from auth.users where email = 'YOUR_ADMIN_EMAIL'
);
```

### 2. Optional: Delete Pre-Taluk Test Complaints

```sql
delete from public.complaints
where taluk_id is null;
```
