-- NOIR networking kit. NOT APPLIED: waits for Tony's "apply it".
-- Rows are page visits (no personal data) and joins (a person typed their own name + phone/email and ticked consent).
create table if not exists noir_network (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day text not null,                      -- Eastern calendar day
  kind text not null check (kind in ('visit','join')),
  source text check (source in ('passenger','restaurant','referral_partner')),      -- who joined
  entry text not null default 'ORGANIC' check (entry in ('DOT_NFC','PASSENGER_QR','RESTAURANT_CARD','DIRECT_REFERRAL','ORGANIC')),   -- how they reached Tony's page
  name text, phone text, email text, business text, neighborhood text, referred_by text,
  comms_pref text check (comms_pref in ('any','call','text','email')),
  wants_demo boolean,
  consent_at timestamptz,
  revoked_at timestamptz                  -- the person asked to be removed
);
create index if not exists noir_network_day on noir_network (day);
alter table noir_network enable row level security;   -- server-only, no public policy
