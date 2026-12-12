-- Optional sender-specific authorization for external SOS sharing.
ALTER TABLE public.homefin_sos_events
ADD COLUMN IF NOT EXISTS external_secret_hash text;
