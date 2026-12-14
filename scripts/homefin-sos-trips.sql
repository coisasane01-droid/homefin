create table if not exists public.homefin_sos_trips (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 device_id uuid not null references public.homefin_sos_account_devices(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null,
 ended_at timestamptz,
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 accuracy double precision check(accuracy between 0 and 1000),
 heading double precision,
 speed double precision,
 updated_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.homefin_sos_trips enable row level security;
revoke all on public.homefin_sos_trips from public,anon,authenticated;
grant select,insert,update,delete on public.homefin_sos_trips to service_role;
create unique index if not exists homefin_sos_one_open_trip on public.homefin_sos_trips(device_id) where ended_at is null;