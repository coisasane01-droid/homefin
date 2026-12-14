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
 phone text not null check (phone ~ '^[+][1-9][0-9]{7,14}),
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
create index if not exists homefin_sos_account_devices_account_idx on public.homefin_sos_account_devices(account_id);
create index if not exists homefin_sos_account_codes_account_idx on public.homefin_sos_account_codes(account_id);
create or replace function public.homefin_activate_independent_sos(p_code_hash text,p_secret_hash text,p_name text)
returns table(device_id uuid,account_id uuid,device_name text)
language plpgsql security definer set search_path = ''
as $
declare v_account uuid; v_device uuid;
begin
 update public.homefin_sos_account_codes c set consumed_at=now()
 where c.code_hash=p_code_hash and c.consumed_at is null and c.expires_at>now()
 and exists(select 1 from public.homefin_sos_accounts a where a.id=c.account_id and a.enabled)
 returning c.account_id into v_account;
 if v_account is null then return; end if;
 insert into public.homefin_sos_account_devices(account_id,name,secret_hash)
 values(v_account,p_name,p_secret_hash) returning id into v_device;
 return query select v_device,v_account,p_name;
end;
$;
revoke all on function public.homefin_activate_independent_sos(text,text,text) from public,anon,authenticated;
grant execute on function public.homefin_activate_independent_sos(text,text,text) to service_role;
commit;
),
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
