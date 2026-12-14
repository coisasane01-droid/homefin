alter table public.homefin_sos_account_contacts add column if not exists invite_hash text, add column if not exists invite_expires_at timestamptz;
create unique index if not exists homefin_sos_contact_invite_idx on public.homefin_sos_account_contacts(invite_hash) where invite_hash is not null;
