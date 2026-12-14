create table if not exists public.homefin_sos_test_events (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 device_id uuid not null references public.homefin_sos_account_devices(id) on delete cascade,
 request_id uuid not null,
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 accuracy double precision check(accuracy >= 0),
 authorized_count integer not null check(authorized_count >= 0),
 created_at timestamptz not null default now(),
 unique(device_id,request_id)
);
alter table public.homefin_sos_test_events enable row level security;
revoke all on public.homefin_sos_test_events from public,anon,authenticated;
grant select,insert,delete on public.homefin_sos_test_events to service_role;
create index if not exists homefin_sos_test_events_account_idx on public.homefin_sos_test_events(account_id,created_at desc);
