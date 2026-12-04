create table if not exists public.homefin_virtual_cards (
 id uuid primary key default gen_random_uuid(),
 family_id text not null,
 slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
 profile jsonb not null default '{}'::jsonb,
 published boolean not null default false,
 updated_at timestamptz not null default now()
);
create index if not exists homefin_virtual_cards_family_idx on public.homefin_virtual_cards(family_id);
alter table public.homefin_virtual_cards enable row level security;
revoke all on public.homefin_virtual_cards from anon, authenticated;
grant select,insert,update,delete on public.homefin_virtual_cards to service_role;
