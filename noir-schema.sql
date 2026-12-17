-- NOIR Phase 1 schema. PROPOSED, NOT APPLIED. Applies only after Tony says "apply it".
-- Plain words: five NEW tables (nothing existing is touched, nothing is dropped or deleted).
--   noir_vehicles        the fleet roster (Alfa Romeo Stelvio Quadrifoglio, Alfa Rosso = the face car since Dec 17, COMING SOON; Buick Envista = no longer the face car; display text is code-owned, see lib/noir.js DISPLAY)
--   noir_interest        people who want to hear first about a coming-soon car or the launch
--   noir_routes          a rider's standing (recurring) route: the rule, who it is for
--   noir_bookings        every advance booking, single trips and each occurrence of a recurring route
--   noir_open_decisions  Tony's open decisions, shown to him in the admin, blank until he answers
-- All five are locked to the server (row security on, no public policy): the site reads and writes them only through its own functions.
create table if not exists noir_vehicles (
  id text primary key, name text not null, make text, model text, trim text, year int, color text,
  klass text not null check (klass in ('standard','luxury')),
  status text not null default 'coming_soon' check (status in ('active','coming_soon','retired')),
  gates jsonb not null default '{"purchased":false,"insured":false,"verified":false,"approved":false}'::jsonb,
  blurb text, sort int not null default 0, updated_at timestamptz not null default now()
);
create table if not exists noir_interest (
  id uuid primary key default gen_random_uuid(), vehicle_id text, kind text not null default 'vehicle',
  name text, phone text, email text, consent_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table if not exists noir_routes (
  id uuid primary key default gen_random_uuid(), contact jsonb not null, contact_key text not null,
  pickup text not null, dropoff text not null, klass text not null default 'standard',
  rule jsonb not null, overrides jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active','paused','ended')), created_at timestamptz not null default now()
);
create table if not exists noir_bookings (
  id uuid primary key default gen_random_uuid(), kind text not null default 'single' check (kind in ('single','occurrence')),
  route_id uuid references noir_routes(id) on delete set null, status text not null default 'requested'
    check (status in ('requested','confirmed','assigned','in_progress','completed','cancelled','no_show')),
  hold_note text, vehicle_id text, klass text not null default 'standard',
  pickup text not null, dropoff text not null, starts_at timestamptz not null, ends_at timestamptz not null,
  passengers int not null default 1, contact jsonb not null, contact_key text not null, notes text,
  created_at timestamptz not null default now()
);
create index if not exists noir_bookings_time on noir_bookings (starts_at);
create index if not exists noir_bookings_route on noir_bookings (route_id);
create table if not exists noir_open_decisions (
  key text primary key, label text not null, answer text, answered_at timestamptz
);
alter table noir_vehicles enable row level security; alter table noir_interest enable row level security;
alter table noir_routes enable row level security; alter table noir_bookings enable row level security; alter table noir_open_decisions enable row level security;
insert into noir_vehicles (id,name,make,model,trim,year,color,klass,status,gates,blurb,sort) values
 ('envista-2024','Buick Envista','Buick','Envista',null,2024,'Black','standard','active','{"purchased":true,"insured":false,"verified":false,"approved":false}','The standard car. Clean, quiet, on time.',1),
 ('stelvio-quadrifoglio','Alfa Romeo Stelvio Quadrifoglio','Alfa Romeo','Stelvio','Quadrifoglio',2018,'Alfa Rosso','luxury','coming_soon','{"purchased":false,"insured":false,"verified":false,"approved":false}','The luxury line. 505 HP, 2.9L twin-turbo V6, Q4 all-wheel drive. Coming soon: join the list to hear first.',2)
on conflict (id) do nothing;
insert into noir_open_decisions (key,label) values
 ('service_area','Launch city and service area'),('pricing','Pricing by class, and the platform cut / driver split'),
 ('cancellation','Cancellation and no-show policy (single trips and each recurring occurrence)'),('payment_mode','Deposit or pay-in-full (and for a recurring series)'),
 ('driver_insurance','Driver insurance verification standard'),('payment_provider','Payment provider'),('launch_date','Launch date'),
 ('recurring_horizon','How far ahead recurring occurrences are created')
on conflict (key) do nothing;
