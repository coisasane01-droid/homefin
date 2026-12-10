alter table public.homefin_nfc_tags add column if not exists category text not null default 'object' check (category in ('object','child','pet','senior','device'));
alter table public.homefin_nfc_tags add column if not exists photo text not null default '' check (length(photo)<=400000);
alter table public.homefin_nfc_tags add column if not exists contact text not null default '' check (length(contact)<=40);
