CREATE TABLE IF NOT EXISTS public.homefin_sos_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id text NOT NULL,
 sender_name text NOT NULL CHECK (char_length(sender_name) BETWEEN 1 AND 100),
 latitude double precision CHECK (latitude BETWEEN -90 AND 90),
 longitude double precision CHECK (longitude BETWEEN -180 AND 180),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz,
 CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_homefin_sos_family ON public.homefin_sos_events(family_id,created_at DESC);
ALTER TABLE public.homefin_sos_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_sos_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.homefin_sos_events TO service_role;
