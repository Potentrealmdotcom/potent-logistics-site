-- BODEGA vending spend ledger (G113 gate: $50 or more opens the way behind the machine).
-- APPLIED to live Supabase Dec 17 2026 (Tony's order, relayed by Quill): bodega_vending_spend, RLS on, no policies. coin_ref is unique so a purchase can never be counted twice.
create table if not exists bodega_vending_spend (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  item text not null,
  amount_cents integer not null check (amount_cents > 0),
  coin_ref text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists bodega_vending_spend_email_idx on bodega_vending_spend (lower(email));
alter table bodega_vending_spend enable row level security;
-- no policies: only the server (service role) reads or writes this table.
