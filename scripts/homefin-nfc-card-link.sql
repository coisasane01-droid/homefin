alter table public.homefin_nfc_tags add column if not exists card_id uuid references public.homefin_virtual_cards(id) on delete set null;
