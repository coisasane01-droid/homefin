CREATE TABLE IF NOT EXISTS public.homefin_protection_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), family_id text NOT NULL, name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 100), phone text NOT NULL CHECK(phone ~ '^[1-9][0-9]{9,14}$'), UNIQUE(family_id,phone));
CREATE TABLE IF NOT EXISTS public.homefin_protection_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), family_id text NOT NULL, token uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('sos','trip')), name text NOT NULL, destination text NOT NULL DEFAULT '', sos_id uuid, latitude double precision CHECK(latitude BETWEEN -90 AND 90), longitude double precision CHECK(longitude BETWEEN -180 AND 180), accuracy double precision, speed double precision, updated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, ended_at timestamptz, arrived boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS homefin_protection_links_family ON public.homefin_protection_links(family_id,created_at DESC);
ALTER TABLE public.homefin_protection_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homefin_protection_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_protection_contacts,public.homefin_protection_links FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.homefin_protection_contacts,public.homefin_protection_links TO service_role;