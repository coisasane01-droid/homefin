CREATE TABLE IF NOT EXISTS public.homefin_native_push_tokens (
 token text PRIMARY KEY CHECK (length(token) BETWEEN 20 AND 4096),
 family_id text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS homefin_native_push_family_idx ON public.homefin_native_push_tokens(family_id);
ALTER TABLE public.homefin_native_push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homefin_native_push_tokens FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homefin_native_push_tokens TO service_role;
