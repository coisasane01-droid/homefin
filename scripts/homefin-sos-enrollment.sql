CREATE TABLE IF NOT EXISTS public.homefin_sos_enrollment (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id text NOT NULL,
 code_hash text NOT NULL UNIQUE,
 device_name text NOT NULL,
 expires_at timestamptz NOT NULL,
 consumed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.homefin_sos_enrollment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_sos_enrollment FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homefin_sos_enrollment TO service_role;
CREATE INDEX IF NOT EXISTS homefin_sos_enrollment_family_idx ON public.homefin_sos_enrollment(family_id);
