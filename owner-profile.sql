-- OWNER PROFILE (Tony). Additive only; safe to re-run. NOT yet applied to Supabase (awaiting go-ahead).
create table if not exists public.owner_profile (
  owner_key text primary key,                 -- same key Elevate uses for his owner login
  display_name text,
  timezone text not null default 'America/New_York',
  schedule jsonb,                             -- weekly blocks (driving / manny / free); code default in lib/owner-profile.js
  data jsonb not null default '{}'::jsonb,    -- room for future owner-level facts
  updated_at timestamptz not null default now()
);
-- Tony's SMS list: the launch audience for his future ride app. Private to the owner profile.
create table if not exists public.owner_sms_list (
  id uuid primary key default gen_random_uuid(),
  owner_key text not null references public.owner_profile(owner_key) on delete cascade,
  phone text not null,                        -- E.164
  name text,
  source text,                                -- where the number came from
  consent_at timestamptz,                     -- when/if they agreed to texts (required before any send)
  opted_out boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_key, phone)
);
alter table public.owner_profile enable row level security;
alter table public.owner_sms_list enable row level security;   -- no policies: service role only
