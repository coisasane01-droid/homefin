CREATE TABLE IF NOT EXISTS public.homefin_protection_settings (
 family_id text PRIMARY KEY,
 trips_enabled boolean NOT NULL DEFAULT true
);
ALTER TABLE public.homefin_protection_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_protection_settings FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.homefin_protection_settings TO service_role;