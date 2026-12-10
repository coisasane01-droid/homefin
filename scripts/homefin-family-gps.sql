create table if not exists public.homefin_family_gps (
 id uuid primary key default gen_random_uuid(),
 family_id text not null,
 name text not null check(length(name) between 1 and 100),
 secret_hash text not null,
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 accuracy double precision,
 updated_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists homefin_family_gps_family_idx on public.homefin_family_gps(family_id);
alter table public.homefin_family_gps enable row level security;
revoke all on public.homefin_family_gps from anon, authenticated;
grant all on public.homefin_family_gps to service_role;
