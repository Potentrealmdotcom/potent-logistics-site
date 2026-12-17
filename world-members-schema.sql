-- POTENT WORLD: the member registry. HELD: not applied. Runs only on Tony's explicit "apply it".
-- Until now a World member was only a code tier; there was no member record (see world-enter.js: "member number comes from the member record later").
-- One row per member. Everything on the member page that is not a purchase or a trade comes from here.
create table if not exists world_members (
  member_no    integer primary key check (member_no between 1 and 333),   -- joining order; 333 members
  display_name text not null,
  collector_email text unique,        -- links the member to their Bodega purchases/trades (never returned by the API)
  started_at   timestamptz not null,  -- when they started
  invited_by   integer references world_members(member_no),  -- family tree: who brought them in (root = null). MEANING OF "FAMILY" NEEDS TONY'S CONFIRMATION.
  rank         text,                  -- set by Tony; no rule is invented. null = not set.
  created_at   timestamptz not null default now(),
  check (invited_by is null or invited_by <> member_no)
);
create index if not exists world_members_invited_by_idx on world_members (invited_by);
alter table world_members enable row level security;   -- locked: server (service key) only
