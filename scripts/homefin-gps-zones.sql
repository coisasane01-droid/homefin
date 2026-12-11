CREATE TABLE IF NOT EXISTS public.homefin_gps_zones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id text NOT NULL,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
 latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
 radius_m integer NOT NULL DEFAULT 200 CHECK (radius_m BETWEEN 100 AND 5000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_homefin_gps_zones_family ON public.homefin_gps_zones(family_id);
ALTER TABLE public.homefin_gps_zones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_gps_zones FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homefin_gps_zones TO service_role;
