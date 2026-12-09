create table if not exists public.homefin_nfc_tags (
 id uuid primary key default gen_random_uuid(),
 family_id text not null,
 token uuid not null unique default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 100),
 lost boolean not null default false,
 latitude double precision check (latitude between -90 and 90),
 longitude double precision check (longitude between -180 and 180),
 accuracy double precision,
 reported_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists homefin_nfc_tags_family_idx on public.homefin_nfc_tags(family_id);
alter table public.homefin_nfc_tags enable row level security;
revoke all on public.homefin_nfc_tags from anon, authenticated;
grant select,insert,update,delete on public.homefin_nfc_tags to service_role;
