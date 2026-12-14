-- Independent SOS: no family record or financial session required.
begin;
create table if not exists public.homefin_sos_accounts (
 id uuid primary key default gen_random_uuid(),
 display_name text not null check (char_length(display_name) between 1 and 120),
 enabled boolean not null default true,
 premium_until timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.homefin_sos_account_codes (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.homefin_sos_account_devices (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 120),
 secret_hash text not null unique check (secret_hash ~ '^[0-9a-f]{64}$'),
 revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.homefin_sos_account_contacts (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 120),
 phone text not null check (phone ~ '^\\+[1-9][0-9]{7,14}$'),
 verified_at timestamptz,
 created_at timestamptz not null default now(),
 unique(account_id,phone)
);
alter table public.homefin_sos_accounts enable row level security;
alter table public.homefin_sos_account_codes enable row level security;
alter table public.homefin_sos_account_devices enable row level security;
alter table public.homefin_sos_account_contacts enable row level security;
revoke all on public.homefin_sos_accounts, public.homefin_sos_account_codes, public.homefin_sos_account_devices, public.homefin_sos_account_contacts from public, anon, authenticated;
grant select,insert,update,delete on public.homefin_sos_accounts, public.homefin_sos_account_codes, public.homefin_sos_account_devices, public.homefin_sos_account_contacts to service_role;
commit;
