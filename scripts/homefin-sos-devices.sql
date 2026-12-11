CREATE TABLE IF NOT EXISTS public.homefin_sos_devices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), family_id text NOT NULL, name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 100), secret_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS homefin_sos_devices_family ON public.homefin_sos_devices(family_id);
ALTER TABLE public.homefin_sos_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_sos_devices FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.homefin_sos_devices TO service_role;