-- OWNER LIST: Tony's ADHD list. Applied Dec 9. One NEXT per owner enforced by the unique index.
create table if not exists public.owner_list_items (
  id text primary key,
  owner_key text not null references public.owner_profile(owner_key) on delete cascade,
  bucket text not null check (bucket in ('next','working','waiting')),
  plain text not null check (char_length(plain) <= 220),
  why text,
  keeper text,
  ask text,
  ref text,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
create unique index if not exists owner_list_one_next on public.owner_list_items(owner_key) where bucket = 'next';
alter table public.owner_list_items enable row level security;
insert into public.owner_profile(owner_key, display_name) values ('owner','Tony') on conflict (owner_key) do nothing;
insert into public.owner_list_items(id,owner_key,bucket,plain,why,keeper,ask,ref,sort) values
('next-1','owner','next','Pick the number the RIDE texts go to: a new Twilio number (costs money), or tell me a free one you already have.','The RIDE list tables are live; this is the only thing stopping the text signup.','CONFIDENTE',null,'NOIR launch list',0),
('w-1','owner','working','Make the 16 Keeper portraits (prompts are ready; art comes from your ChatGPT work).',null,'MOLDE',null,'Workers View',1),
('w-2','owner','working','Supabase overage: cause found (dashboard sessions), watch off, replacement traffic check built.',null,'CRIPTA',null,'Log Queries overage',2),
('w-3','owner','working','Keep the Room and door healthy after each deploy.',null,'BASTIDOR',null,'Deploys',3),
('w-4','owner','working','Hold the Georgia gold map and research as the seed for the scanning tech.',null,'VÉU',null,'Gold + charity vision',4),
('w-5','owner','working','Keep the GODMODE money wall reading today''s Stripe total.',null,'COFRE',null,'Money wall',5),
('w-6','owner','working','Tony''s weekly schedule and list live in his owner profile so ƏLEVATE knows his week.',null,'MEMÓRIA',null,'Owner profile',6),
('w-7','owner','working','Plan the Master World (Voice, Mind, Ghost); building waits for your answers.',null,'SOMBRA',null,'Master World',7),
('w-8','owner','working','After the 3 test calls: clean the old physical-service wording out of the voice files and four pages.',null,'CIFRA',null,'Business-model cleanup',8),
('w-9','owner','working','Bodega step 3: size reader plus the model-pick pictures (held for your OK).',null,'ELO',null,'Bodega',9),
('w-10','owner','working','Build the RIDE text list under your owner profile (needs your number first).',null,'CONFIDENTE',null,'NOIR launch list',10),
('t-3','owner','waiting','Answer the three door-security questions (per-person accounts, policy engine, and what lockdown may do).',null,null,'3 answers','Trinity Defense',11),
('t-4','owner','waiting','Master World: what is the vouch, which brains to pay for, the monthly spend ceiling, and send the AEGIS PDF.',null,null,'4 answers','Master World',12),
('t-5','owner','waiting','Dim or hide the POTENT OS and WALLET doors while the OS sleeps?',null,null,'Dim or hide','Room doors',13),
('t-6','owner','waiting','Krav Maga times on Mon and Wed, the pickup length, and weekend breaks for your schedule.',null,null,'A few times','Owner profile',14),
('t-7','owner','waiting','Read your Lyft driver agreement before passengers go on the RIDE list; and say how people agreed to texts.',null,null,'Yes it is fine, or no','NOIR launch list',15),
('t-8','owner','waiting','Casino Game 2 (THE ALCHEMIST), and the Room verdict.',null,null,'Good or not good','Casino / Room',16),
('t-9','owner','waiting','Ask Supabase to forgive the 554 GB log-query overage, or leave it? (Nothing climbs now.)',null,null,'Yes or no','Supabase overage',17)
on conflict (id) do nothing;
