import {nativeSubscriptions,deliverNative} from '../firebase-push.js';
import crypto from 'crypto';
import webpush from 'web-push';
import {isSupportedPushEndpoint} from '../../api/_push-endpoint.js';
export default async function handler(req,res){
 const secret=process.env.HOMEFIN_CRON_SECRET||'', supplied=String(req.headers.authorization||'').replace(/^Bearer /i,'');
 if(req.method!=='POST')return res.status(405).json({error:'Método inválido'});
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(supplied)||!crypto.timingSafeEqual(Buffer.from(secret),Buffer.from(supplied)))return res.status(401).json({error:'Não autorizado'});
 try{
 const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').replace(/\/$/,''),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 webpush.setVapidDetails(process.env.VAPID_SUBJECT||'https://homefinapp.vercel.app',process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
 const db=async(table,q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:method==='POST'?'resolution=ignore-duplicates,return=representation':'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Protection DB '+r.status);return r.status===204?[]:await r.json();};
 const now=Date.now(),iso=new Date(now).toISOString();let sent=0,failed=0;
 const trips=await db('homefin_protection_links',{kind:'eq.trip',ended_at:'is.null',expires_at:'gt.'+iso,select:'id,family_id,created_at,updated_at,arrived,arrived_at,battery_percent,checkin_due_at',limit:'500',order:'created_at.asc'});
 for(const t of trips){
 const notices=[['start',t.created_at,'Viagem iniciada']];if(t.arrived){notices.push(['arrival',t.arrived_at||t.created_at,'Chegada registrada']);}else{
 if(t.checkin_due_at&&Date.parse(t.checkin_due_at)<now)notices.push(['checkin',t.checkin_due_at,'Confirmação de segurança atrasada']);
 if(now-Date.parse(t.updated_at||t.created_at)>120000)notices.push(['offline',t.updated_at||t.created_at,'Localização sem atualização há mais de dois minutos']);
 if(t.battery_percent!=null&&t.battery_percent<=15)notices.push(['battery',t.created_at,'Bateria baixa durante viagem']);}
 const subs=await db('homefin_push_subscriptions',{family_id:'eq.'+t.family_id,user_type:'eq.family',select:'endpoint,subscription'});
 const native=await nativeSubscriptions(t.family_id).catch(()=>[]);
 if(!subs.length&&!native.length)continue;
 for(const [kind,marker,title] of notices){
 const claim=await db('homefin_protection_notices',{on_conflict:'link_id,kind,marker'},'POST',{link_id:t.id,kind,marker});if(!claim.length)continue;
 const results=await Promise.allSettled(subs.filter(s=>isSupportedPushEndpoint(s.endpoint)).map(s=>webpush.sendNotification(s.subscription,JSON.stringify({title:'HomeFin Proteção',body:title+'. Consulte o aplicativo.',url:'https://homefinapp.vercel.app/#/family-protection',tag:'protection-'+t.id+'-'+kind}))));
 const nativeResults=await Promise.allSettled(native.map(row=>deliverNative(row,JSON.stringify({title:'HomeFin Proteção',body:title,url:'/'}))));
 if([...results,...nativeResults].some(x=>x.status==='fulfilled'))sent++;else{failed++;await db('homefin_protection_notices',{link_id:'eq.'+t.id,kind:'eq.'+kind,marker:'eq.'+marker},'DELETE');}
 }
 }
 return res.status(200).json({success:true,sent,failed});
 }catch(e){console.error('Protection routine failed',e.message);return res.status(500).json({error:'Falha na rotina de proteção'});}
}