CREATE TABLE IF NOT EXISTS public.homefin_gps_zone_states (
 family_id text NOT NULL,
 device_id uuid NOT NULL,
 zone_id uuid NOT NULL REFERENCES public.homefin_gps_zones(id) ON DELETE CASCADE,
 inside boolean NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(family_id,device_id,zone_id)
);
CREATE TABLE IF NOT EXISTS public.homefin_gps_zone_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id text NOT NULL,
 device_id uuid NOT NULL,
 zone_id uuid NOT NULL REFERENCES public.homefin_gps_zones(id) ON DELETE CASCADE,
 event_type text NOT NULL CHECK(event_type IN ('entry','exit')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_gps_zone_events_family ON public.homefin_gps_zone_events(family_id,created_at DESC);
ALTER TABLE public.homefin_gps_zone_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homefin_gps_zone_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_gps_zone_states,public.homefin_gps_zone_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.homefin_gps_zone_states,public.homefin_gps_zone_events TO service_role;
