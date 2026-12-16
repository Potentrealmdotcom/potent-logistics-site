-- NOIR Passenger Mode tip survey. NOT APPLIED: waits for Tony's "apply it".
-- Anonymous by design: there is NO column for a name, phone, email, IP, device or booking. ride_token is a random value the screen invents for one ride.
create table if not exists noir_tip_survey (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  shift_day text not null,                 -- Eastern calendar day the answer came in
  ride_token text not null,                -- random, per ride, linked to nothing
  tip_method text check (tip_method in ('app','cash','both','notyet','rather_not')),
  app_band text check (app_band in ('under2','2to5','5to10','10plus')),
  app_amount numeric(7,2) check (app_amount is null or (app_amount >= 0 and app_amount <= 500)),
  cash_band text check (cash_band in ('under2','2to5','5to10','10plus')),
  cash_amount numeric(7,2) check (cash_amount is null or (cash_amount >= 0 and cash_amount <= 500)),
  q_id text, q_answer text
);
create index if not exists noir_tip_survey_day on noir_tip_survey (shift_day);
-- Tony types the tip total Uber's earnings screen showed him for a day.
create table if not exists noir_tip_uber (
  shift_day text primary key,
  uber_tip_total numeric(9,2) not null check (uber_tip_total >= 0),
  updated_at timestamptz not null default now()
);
alter table noir_tip_survey enable row level security; alter table noir_tip_uber enable row level security;  -- server-only, no public policy
