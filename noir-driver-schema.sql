-- NOIR driver side. PROPOSED, NOT APPLIED. Applies only after Tony says "apply it".
-- Plain words: NEW tables only (nothing existing is touched, nothing is dropped or deleted). All locked to the server (row security on, no public policy).
-- Three SEPARATE gates live in noir_drivers.status:  applied -> approved (Tony approves driver) -> authorized (cleared for PAID bookings).
-- Authorized needs documents + checks + the company's own Georgia licensing and for-hire insurance. It is not tied to one licence path (limousine carrier or TNC).
-- No SSN, bank numbers, passwords or full background reports are ever stored here: the check vendor holds them; we keep a reference id and a result.
create table if not exists noir_drivers (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'applied' check (status in ('applied','approved','authorized','suspended','rejected')),
  name text not null, preferred text, phone text not null, email text not null, city text, zip text, license_state text,
  years_driving numeric, years_professional numeric,
  application jsonb not null default '{}'::jsonb,           -- the full application as submitted (availability, interests, referral)
  owner_notes text, applied_at timestamptz not null default now(), approved_at timestamptz, authorized_at timestamptz, updated_at timestamptz not null default now()
);
create index if not exists noir_drivers_status on noir_drivers (status);
create table if not exists noir_driver_vehicles (
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade,
  year int, make text, model text, trim text, color text, vin text, plate text, plate_state text,
  status text not null default 'pending' check (status in ('pending','approved','suspended','rejected')), approved_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists noir_driver_documents (
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade,
  type text not null check (type in ('drivers_license','vehicle_registration','insurance_for_hire','vehicle_inspection','w9','other')),
  storage_path text, last4 text, expires date, status text not null default 'pending' check (status in ('pending','verified','rejected','expired')),
  verified_at timestamptz, reviewer_note text, created_at timestamptz not null default now()
);
create table if not exists noir_driver_checks (
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade,
  vendor text, reference_id text, kind text not null check (kind in ('criminal','sex_offender','mvr')),
  result text not null default 'pending' check (result in ('pending','clear','review','fail')), completed_at timestamptz, expires date,
  created_at timestamptz not null default now()
);
create table if not exists noir_driver_consents (
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade,
  kind text not null, version text, signed_at timestamptz not null default now(), ip text
);
create table if not exists noir_driver_events (            -- append-only: every status change and who made it
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade,
  at timestamptz not null default now(), actor text not null, action text not null, detail jsonb
);
create table if not exists noir_driver_assignments (        -- a booking given to a driver; decline carries no penalty and just returns it to the owner list
  id uuid primary key default gen_random_uuid(), driver_id uuid not null references noir_drivers(id) on delete cascade, booking_id uuid references noir_bookings(id) on delete cascade,
  route_id uuid references noir_routes(id) on delete set null, backup boolean not null default false,
  state text not null default 'offered' check (state in ('offered','accepted','declined','completed')), rider_price numeric, driver_pay numeric, take_rate_pct numeric,
  paid_miles numeric, positioning_miles numeric, clock_minutes numeric, tips numeric, created_at timestamptz not null default now()
);
alter table noir_drivers enable row level security; alter table noir_driver_vehicles enable row level security; alter table noir_driver_documents enable row level security;
alter table noir_driver_checks enable row level security; alter table noir_driver_consents enable row level security; alter table noir_driver_events enable row level security; alter table noir_driver_assignments enable row level security;
insert into noir_open_decisions (key,label) values
 ('take_rate_pct','NOIR fixed cut of every fare, in percent (one flat number, never varies by trip; shown to drivers before they accept)'),
 ('licence_path','Georgia licence path: limousine carrier or TNC (decide after talking to DPS or a lawyer)'),
 ('dps_licence_received','Georgia DPS licence/certificate received? (answer yes received when you hold it)'),
 ('carrier_insurance_in_place','For-hire carrier insurance bound? (answer yes in place when it is)'),
 ('mileage_rate','Mileage deduction rate per mile in dollars for the driver tax summary (the current IRS business rate; confirm with a tax professional)')
on conflict (key) do nothing;
