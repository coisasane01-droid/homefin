import {nativeSubscriptions,deliverNative} from '../firebase-push.js';
import crypto from 'crypto';
import webpush from 'web-push';
import { isSupportedPushEndpoint } from '../../api/_push-endpoint.js';

const FAMILY_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;

function authorized(req) {
  const expected = process.env.HOMEFIN_CRON_SECRET || '';
  const match = String(req.headers?.authorization || '').match(/^Bearer\s+(.+)$/i);
  const supplied = match?.[1] || '';
  if (!expected || expected.length < 32 || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function saoPauloDate(offsetDays = 0) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const base = new Date(Date.UTC(
    Number(values.year), Number(values.month) - 1, Number(values.day) + offsetDays
  ));
  return `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, '0')}-${String(base.getUTCDate()).padStart(2, '0')}`;
}

function configureWebPush() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error('Chaves VAPID não configuradas.');
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'https://homefinapp.vercel.app',
    publicKey,
    privateKey
  );
}

function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Configuração segura do Supabase indisponível.');
  return { url: url.replace(/\/+$/, ''), key };
}

async function dbRequest(path, init = {}) {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
  });
  const body = await response.text();
  if (!response.ok) {
    console.error('Falha na rotina automática Push:', response.status, body.slice(0, 300));
    throw new Error('Falha ao consultar ou atualizar o banco de notificações.');
  }
  if (!body) return null;
  return JSON.parse(body);
}

async function claimNotice(familyId, billId, dueDate, noticeType) {
  const result = await dbRequest('rpc/homefin_claim_push_due_bill', {
    method: 'POST',
    body: JSON.stringify({
      p_family_id: familyId,
      p_bill_id: billId,
      p_due_date: dueDate,
      p_notice_type: noticeType,
    }),
  });
  return result === true || (Array.isArray(result) && result[0] === true);
}

async function finishNotice(familyId, billId, dueDate, noticeType, sent) {
  const params = new URLSearchParams({
    family_id: `eq.${familyId}`,
    bill_id: `eq.${billId}`,
    due_date: `eq.${dueDate}`,
    notice_type: `eq.${noticeType}`,
  });
  if (sent) {
    await dbRequest(`homefin_push_due_notices?${params}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ status: 'sent', sent_at: new Date().toISOString() }),
    });
  } else {
    await dbRequest(`homefin_push_due_notices?${params}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
  }
}

function notificationUrl(familyId) {
  return `https://homefinapp.vercel.app/#/login?family=${encodeURIComponent(familyId)}`;
}

async function removeExpired(endpoint, familyId) {
  const params = new URLSearchParams({
    endpoint: `eq.${endpoint}`,
    family_id: `eq.${familyId}`,
    user_type: 'eq.family',
  });
  await dbRequest(`homefin_push_subscriptions?${params}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  if (!authorized(req)) {
    return res.status(401).json({ error: 'Não autorizado.' });
  }

  try {
    configureWebPush();

    const today = saoPauloDate(0);
    const tomorrow = saoPauloDate(1);
    const rows = await dbRequest(
      'homefin_data?select=family_id,data'
    ) || [];

    let checked = 0;
    let sentNotices = 0;
    let failedNotices = 0;
    let skipped = 0;

    for (const row of rows) {
      const familyId = row?.family_id;
      const data = row?.data;
      if (
        typeof familyId !== 'string' ||
        !FAMILY_ID_PATTERN.test(familyId) ||
        !data ||
        data.settings?.notificationsEnabled !== true ||
        data.settings?.notificationPreferences?.push === false
      ) {
        skipped++;
        continue;
      }

      const subscriptionsQuery = new URLSearchParams({
        family_id: `eq.${familyId}`,
        user_type: 'eq.family',
        select: 'subscription,endpoint',
      });
      const subscriptions = await dbRequest(
        `homefin_push_subscriptions?${subscriptionsQuery}`
      ) || [];

      subscriptions.push(...await nativeSubscriptions(familyId).catch(()=>[]));
      if (!subscriptions.length) {
        skipped++;
        continue;
      }

      const bills = Array.isArray(data.bills) ? data.bills : [];
      for (const bill of bills) {
        if (
          !bill ||
          typeof bill.id !== 'string' ||
          bill.status !== 'pending' ||
          ![today, tomorrow].includes(bill.dueDate)
        ) continue;

        const noticeType = bill.dueDate === today ? 'due_today' : 'due_tomorrow';
        checked++;

        const claimed = await claimNotice(
          familyId, bill.id, bill.dueDate, noticeType
        );
        if (!claimed) continue;

        const amount = (Number(bill.amount || 0) + Number(bill.subCategoryAmount || 0))
          .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        const title = noticeType === 'due_today'
          ? 'Conta vencendo hoje!'
          : 'Conta vence amanhã!';
        const message = `A conta "${String(bill.description || 'Conta').slice(0, 120)}" ${noticeType === 'due_today' ? 'vence hoje' : 'vence amanhã'}. Valor: ${amount}`;

        const payload = JSON.stringify({
          title,
          body: message,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          url: notificationUrl(familyId),
        });

        const results = await Promise.allSettled(subscriptions.map(async subscription => {
          if (subscription.nativeToken) {try{await deliverNative(subscription,payload);return {sent:true,expired:false};}catch{return {sent:false,expired:false};}}
          if (!isSupportedPushEndpoint(subscription.endpoint)) {
            return { sent: false, expired: false };
          }
          try {
            await webpush.sendNotification(subscription.subscription, payload);
            return { sent: true, expired: false };
          } catch (error) {
            const status = Number(error?.statusCode || 0);
            return {
              sent: false,
              expired: status === 404 || status === 410,
              endpoint: subscription.endpoint,
            };
          }
        }));

        const outcomes = results
          .filter(result => result.status === 'fulfilled')
          .map(result => result.value);
        const successful = outcomes.filter(result => result.sent).length;
        const expired = outcomes.filter(result => result.expired);

        for (const item of expired) {
          try {
            await removeExpired(item.endpoint, familyId);
          } catch (error) {
            console.error('Não foi possível remover inscrição Push expirada.');
          }
        }

        await finishNotice(
          familyId, bill.id, bill.dueDate, noticeType, successful > 0
        );

        if (successful > 0) sentNotices++;
        else failedNotices++;
      }

      // Eventos da agenda: um aviso por evento no dia marcado.
      const agendaEvents = Array.isArray(data.events) ? data.events : [];
      for (const event of agendaEvents) {
        const eventDate = typeof event?.start === 'string' ? event.start.slice(0, 10) : '';
        if (
          !event ||
          typeof event.id !== 'string' ||
          !event.id.trim() ||
          ![today, tomorrow].includes(eventDate)
        ) continue;

        checked++;
        const noticeType = eventDate === today ? 'event_today' : 'event_tomorrow';
        const claimed = await claimNotice(familyId, event.id, eventDate, noticeType);
        if (!claimed) continue;

        const startText = typeof event.start === 'string' ? event.start.slice(11, 16) : '';
        const hasTime = !event.allDay && /^([01]\d|2[0-3]):[0-5]\d$/.test(startText) && startText !== '00:00';
        const location = typeof event.location === 'string' && event.location.trim()
          ? ` Local: ${event.location.trim().slice(0, 100)}.`
          : '';
        const whenText = noticeType === 'event_tomorrow' ? 'amanhã' : 'hoje';
        const message = `${String(event.title || 'Evento da agenda').slice(0, 120)}. ${hasTime ? `Horário: ${startText}.` : `Evento previsto para ${whenText}.`}${location}`;
        const payload = JSON.stringify({
          title: noticeType === 'event_tomorrow' ? 'Lembrete: evento amanhã!' : 'Você tem um evento hoje!',
          body: message.slice(0, 500),
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          url: `https://homefinapp.vercel.app/#/calendar`,
        });

        const results = await Promise.allSettled(subscriptions.map(async subscription => {
          if (subscription.nativeToken) {try{await deliverNative(subscription,payload);return {sent:true,expired:false};}catch{return {sent:false,expired:false};}}
          if (!isSupportedPushEndpoint(subscription.endpoint)) {
            return { sent: false, expired: false };
          }
          try {
            await webpush.sendNotification(subscription.subscription, payload);
            return { sent: true, expired: false };
          } catch (error) {
            const status = Number(error?.statusCode || 0);
            return {
              sent: false,
              expired: status === 404 || status === 410,
              endpoint: subscription.endpoint,
            };
          }
        }));

        const outcomes = results
          .filter(result => result.status === 'fulfilled')
          .map(result => result.value);
        const successful = outcomes.filter(result => result.sent).length;
        const expired = outcomes.filter(result => result.expired);

        for (const item of expired) {
          try {
            await removeExpired(item.endpoint, familyId);
          } catch {
            console.error('Não foi possível remover inscrição Push expirada.');
          }
        }

        await finishNotice(familyId, event.id, eventDate, noticeType, successful > 0);
        if (successful > 0) sentNotices++;
        else failedNotices++;
      }
      // Pet Premium: avisos diários, separados por família e registro.
      try {
        const petQuery = new URLSearchParams({family_id:'eq.'+familyId,next_date:'in.('+today+','+tomorrow+')',select:'id,pet_id,title,category,next_date',category:'in.(vaccine,medicine,food,exam)'});
        const care = await dbRequest('homefin_pet_care?'+petQuery) || [];
        for (const item of care) {
          const kind = item.next_date === today ? 'pet_today' : 'pet_tomorrow';
          const claim = await dbRequest('rpc/homefin_claim_pet_notice',{method:'POST',body:JSON.stringify({p_family_id:familyId,p_record_id:item.id,p_due_date:item.next_date,p_notice_type:kind})});
          if (claim !== true) continue;
          checked++;
          const labels={vaccine:'Vacinação',medicine:'Medicamento',food:'Alimentação',exam:'Exame / consulta'};
          const payload=JSON.stringify({title:'🐾 HomeFin Pet — '+(kind==='pet_today'?'Hoje':'Amanhã'),body:(labels[item.category]||'Cuidado')+': '+String(item.title).slice(0,120),icon:'/pwa-192x192.png',badge:'/pwa-192x192.png',url:'https://homefinapp.vercel.app/#/pets'});
          const outcomes=await Promise.allSettled(subscriptions.map(async sub=>{
            if(sub.nativeToken){try{await deliverNative(sub,payload);return true;}catch{return false;}}
            if(!isSupportedPushEndpoint(sub.endpoint))return false;
            try{await webpush.sendNotification(sub.subscription,payload);return true;}catch(e){if([404,410].includes(Number(e.statusCode)))await removeExpired(sub.endpoint,familyId).catch(()=>{});return false;}
          }));
          const sent=outcomes.some(x=>x.status==='fulfilled'&&x.value===true);
          const q=new URLSearchParams({family_id:'eq.'+familyId,record_id:'eq.'+item.id,due_date:'eq.'+item.next_date,notice_type:'eq.'+kind});
          await dbRequest('homefin_pet_notices?'+q,sent?{method:'PATCH',body:JSON.stringify({sent_at:new Date().toISOString()}),headers:{Prefer:'return=minimal'}}:{method:'DELETE',headers:{Prefer:'return=minimal'}});
          if(sent)sentNotices++;else failedNotices++;
        }
      } catch(error) { console.error('Falha nos lembretes Pet:',error.message); failedNotices++; }
      // Lembretes da Lista de Compras: enviar no dia escolhido para comprar.
      const shoppingItems = Array.isArray(data.shoppingList) ? data.shoppingList : [];
      for (const item of shoppingItems) {
        if (
          !item ||
          typeof item.id !== 'string' ||
          item.checked === true ||
          item.dueDate !== today
        ) continue;

        checked++;
        const noticeType = 'shopping_due';
        const claimed = await claimNotice(familyId, item.id, today, noticeType);
        if (!claimed) continue;

        const payload = JSON.stringify({
          title: 'Dia de fazer compras! 🛒',
          body: `Não esqueça de comprar: ${String(item.name || 'Item da lista').slice(0, 180)}.`,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          url: notificationUrl(familyId),
        });

        const results = await Promise.allSettled(subscriptions.map(async subscription => {
          if (subscription.nativeToken) {try{await deliverNative(subscription,payload);return {sent:true,expired:false};}catch{return {sent:false,expired:false};}}
          if (!isSupportedPushEndpoint(subscription.endpoint)) return { sent: false, expired: false };
          try {
            await webpush.sendNotification(subscription.subscription, payload);
            return { sent: true, expired: false };
          } catch (error) {
            const status = Number(error?.statusCode || 0);
            return { sent: false, expired: status === 404 || status === 410, endpoint: subscription.endpoint };
          }
        }));
        const outcomes = results.filter(result => result.status === 'fulfilled').map(result => result.value);
        const successful = outcomes.filter(result => result.sent).length;
        for (const expired of outcomes.filter(result => result.expired)) {
          try { await removeExpired(expired.endpoint, familyId); } catch {
            console.error('Não foi possível remover inscrição Push expirada.');
          }
        }
        await finishNotice(familyId, item.id, today, noticeType, successful > 0);
        if (successful > 0) sentNotices++;
        else failedNotices++;
      }
    }

    return res.status(200).json({
      success: true,
      checked,
      sentNotices,
      failedNotices,
      skipped,
      date: today,
      timezone: 'America/Sao_Paulo',
    });
  } catch (error) {
    console.error(
      'Erro na rotina automática Push:',
      error instanceof Error ? error.message : 'erro desconhecido'
    );
    return res.status(500).json({ error: 'Falha na rotina automática de notificações.' });
  }
}
