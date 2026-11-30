import crypto from 'node:crypto';

const MAX_BODY_BYTES = 1024 * 1024;

function json(res, status, body) {
  return res.status(status).json(body);
}

function getConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Configuração server-side do Supabase ausente.');
  return { url: url.replace(/\\/+$/, ''), key };
}

async function db(path, init = {}) {
  const { url, key } = getConfig();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
      ...(init.headers || {}),
    },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Supabase WhatsApp HTTP ${response.status}`);
  return response;
}

function verifySignature(req) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return false;
  const raw = req.rawBody;
  if (!raw || !(Buffer.isBuffer(raw) || typeof raw === 'string')) return false;
  const supplied = String(req.headers?.['x-hub-signature-256'] || '');
  if (!/^sha256=[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/\\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const mode = String(req.query?.['hub.mode'] || req.query?.hub_mode || '');
    const token = String(req.query?.['hub.verify_token'] || req.query?.hub_verify_token || '');
    const challenge = String(req.query?.['hub.challenge'] || req.query?.hub_challenge || '');
    if (mode === 'subscribe' && process.env.WHATSAPP_VERIFY_TOKEN &&
        crypto.timingSafeEqual(Buffer.from(token), Buffer.from(process.env.WHATSAPP_VERIFY_TOKEN))) {
      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Webhook verification failed');
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: 'Método não permitido.' });
  }

  try {
    if (!verifySignature(req)) return json(res, 401, { error: 'Assinatura do webhook inválida.' });
    const rawLength = Buffer.isBuffer(req.rawBody) ? req.rawBody.length : Buffer.byteLength(String(req.rawBody || ''));
    if (rawLength > MAX_BODY_BYTES) return json(res, 413, { error: 'Webhook muito grande.' });

    const body = req.body || JSON.parse(Buffer.from(req.rawBody).toString('utf8'));
    if (body.object !== 'whatsapp_business_account') return json(res, 200, { received: true });

    const rows = [];
    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'messages') continue;
        for (const message of change.value?.messages || []) {
          const phone = normalizePhone(message.from);
          if (!phone || !message.id) continue;
          const type = String(message.type || 'unknown').slice(0, 40);
          const text = type === 'text' ? String(message.text?.body || '').slice(0, 4000) : null;
          rows.push({
            wa_message_id: String(message.id).slice(0, 255),
            phone_e164: phone,
            direction: 'inbound',
            message_type: type,
            message_text: text,
            processing_status: 'received',
            metadata: { timestamp: message.timestamp || null },
          });
        }
      }
    }

    if (rows.length) {
      await db('homefin_whatsapp_messages?on_conflict=wa_message_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      });
    }
    return json(res, 200, { received: true, accepted: rows.length });
  } catch (error) {
    console.error('HomeFin WhatsApp webhook:', error?.message || error);
    return json(res, 500, { error: 'Falha ao processar webhook.' });
  }
}
