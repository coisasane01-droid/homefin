-- HomeFin Bot WhatsApp: estrutura inicial segura
-- Execute no SQL Editor do Supabase antes de ativar o webhook.
CREATE TABLE IF NOT EXISTS public.homefin_whatsapp_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  enabled boolean NOT NULL DEFAULT false,
  display_name text NOT NULL DEFAULT 'Bot HomeFin',
  phone_number_id text,
  business_account_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.homefin_whatsapp_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL,
  family_id text NOT NULL,
  member_label text,
  permissions jsonb NOT NULL DEFAULT '{"read":true,"write":false}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','blocked','revoked')),
  verification_hash text,
  verification_expires_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (phone_e164, family_id)
);
CREATE INDEX IF NOT EXISTS homefin_whatsapp_links_phone_idx
  ON public.homefin_whatsapp_links (phone_e164, status);
CREATE INDEX IF NOT EXISTS homefin_whatsapp_links_family_idx
  ON public.homefin_whatsapp_links (family_id, status);

CREATE TABLE IF NOT EXISTS public.homefin_whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wa_message_id text UNIQUE,
  phone_e164 text NOT NULL,
  family_id text,
  direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
  message_type text NOT NULL DEFAULT 'text',
  message_text text,
  processing_status text NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received','processing','processed','awaiting_confirmation','failed','ignored')),
  error_code text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX IF NOT EXISTS homefin_whatsapp_messages_family_created_idx
  ON public.homefin_whatsapp_messages (family_id, created_at DESC);
CREATE INDEX IF NOT EXISTS homefin_whatsapp_messages_phone_created_idx
  ON public.homefin_whatsapp_messages (phone_e164, created_at DESC);

CREATE TABLE IF NOT EXISTS public.homefin_whatsapp_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL,
  family_id text NOT NULL,
  action_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'awaiting_confirmation'
    CHECK (status IN ('awaiting_confirmation','confirmed','executed','cancelled','expired','failed')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  executed_at timestamptz
);
CREATE INDEX IF NOT EXISTS homefin_whatsapp_actions_pending_idx
  ON public.homefin_whatsapp_actions (phone_e164, status, expires_at);

ALTER TABLE public.homefin_whatsapp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homefin_whatsapp_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homefin_whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homefin_whatsapp_actions ENABLE ROW LEVEL SECURITY;

-- Nenhum acesso direto pelo cliente. Somente endpoints server-side com service role.
REVOKE ALL ON public.homefin_whatsapp_settings FROM anon, authenticated;
REVOKE ALL ON public.homefin_whatsapp_links FROM anon, authenticated;
REVOKE ALL ON public.homefin_whatsapp_messages FROM anon, authenticated;
REVOKE ALL ON public.homefin_whatsapp_actions FROM anon, authenticated;

INSERT INTO public.homefin_whatsapp_settings (id, enabled)
VALUES (true, false)
ON CONFLICT (id) DO NOTHING;
