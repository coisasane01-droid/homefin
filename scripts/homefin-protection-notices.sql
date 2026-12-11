CREATE TABLE IF NOT EXISTS public.homefin_protection_notices (link_id uuid NOT NULL REFERENCES public.homefin_protection_links(id) ON DELETE CASCADE, kind text NOT NULL, marker timestamptz NOT NULL, PRIMARY KEY(link_id,kind,marker));
ALTER TABLE public.homefin_protection_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_protection_notices FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.homefin_protection_notices TO service_role;