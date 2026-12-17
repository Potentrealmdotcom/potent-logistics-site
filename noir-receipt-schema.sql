-- NOIR Passenger Mode: RECEIPT CHECK. NOT APPLIED: waits for Tony's "apply it".
-- A passenger may scan a QR (separate from the Dot profile QR) and upload their OWN ride-receipt screenshot from their own phone.
-- Nothing is ever pulled from any rider app. The original file is stored untouched (sha256 recorded). Consent for dispute-evidence use and for marketing use are separate timestamps.
-- Private storage bucket: nothing here is public.
insert into storage.buckets (id, name, public) values ('noir-receipts', 'noir-receipts', false) on conflict (id) do nothing;

create table if not exists noir_receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  shift_day text not null,                       -- Eastern calendar day of the upload
  trip_token text not null,                      -- identifies ONE trip; the same random value the tablet's tip survey uses for that ride (this is the survey link)
  key_hash text not null,                        -- sha256 of the secret the uploader's phone holds; lets the uploader confirm or delete their own upload, nobody else
  file_path text not null,                       -- storage path in noir-receipts (the ORIGINAL, never altered)
  file_sha256 text not null,
  mime text not null, bytes integer not null,
  rider_fare numeric(9,2) check (rider_fare is null or (rider_fare >= 0 and rider_fare <= 2000)),
  rider_tip numeric(9,2) check (rider_tip is null or (rider_tip >= 0 and rider_tip <= 2000)),
  rider_total numeric(9,2) check (rider_total is null or (rider_total >= 0 and rider_total <= 2000)),
  rider_weekly numeric(9,2) check (rider_weekly is null or (rider_weekly >= 0 and rider_weekly <= 5000)),   -- what the passenger says they spend on rides in a typical week (their own figure, optional)
  detected jsonb,                                -- machine-read suggestions, only if a reader is ever approved; null until then. Never shown as fact.
  confirmed_at timestamptz,                      -- the passenger confirmed the three numbers
  consent_dispute_at timestamptz,                -- may be kept and used as dispute evidence
  consent_marketing_at timestamptz,              -- may be used (numbers only, no personal details) in marketing
  purpose_ended_at timestamptz,                  -- retention (Tony, Dec 17): kept while needed (open dispute / active comparison); once the purpose ends this is set and the evidence may be deleted
  redacted_path text, redacted_at timestamptz    -- a separate copy with personal details covered; only this copy may ever be shared
);
create index if not exists noir_receipts_trip on noir_receipts (trip_token);
-- what Tony's own driver statement shows for the same trip (he types it; he can attach the statement screenshot)
create table if not exists noir_receipt_driver (
  trip_token text primary key,
  fare numeric(9,2) check (fare is null or fare >= 0), tip numeric(9,2) check (tip is null or tip >= 0), total numeric(9,2) check (total is null or total >= 0),
  shot_path text, shot_sha256 text, note text, updated_at timestamptz not null default now()
);
-- payment adjustments that explain a difference (a refund, a promo, a tip change). Signed amounts.
create table if not exists noir_receipt_adjustments (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), trip_token text not null,
  kind text not null check (kind in ('tip_adjustment','fare_adjustment','refund','promo','other')),
  amount numeric(9,2) not null check (amount between -2000 and 2000), note text
);
create index if not exists noir_receipt_adj_trip on noir_receipt_adjustments (trip_token);
alter table noir_receipts enable row level security; alter table noir_receipt_driver enable row level security; alter table noir_receipt_adjustments enable row level security;  -- server-only, no public policy
