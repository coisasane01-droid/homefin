ALTER TABLE public.homefin_protection_links ADD COLUMN IF NOT EXISTS distance_m double precision NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS arrived_at timestamptz, ADD COLUMN IF NOT EXISTS battery_percent integer CHECK(battery_percent BETWEEN 0 AND 100);
CREATE TABLE IF NOT EXISTS public.homefin_protection_points (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), link_id uuid NOT NULL REFERENCES public.homefin_protection_links(id) ON DELETE CASCADE, latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180), created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS protection_points_link_time ON public.homefin_protection_points(link_id,created_at);
ALTER TABLE public.homefin_protection_points ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_protection_points FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.homefin_protection_points TO service_role;