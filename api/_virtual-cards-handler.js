import {randomBytes,createHash} from 'node:crypto';
import { sosPushProviders,normalizeSosPush,sendSosTestPush } from '../server/sos-test-push.js';
async function notifyAndroidFamily(familyId,title){try{const rows=await nativeSubscriptions(familyId);const results=await Promise.allSettled(rows.map(row=>deliverNative(row,JSON.stringify({title,body:'Consulte o aplicativo.',url:'/'}))));return results.filter(x=>x.status==='fulfilled').length;}catch{return 0;}}
import {nativeSubscriptions,deliverNative} from '../server/firebase-push.js';
import { verifyAdminSession } from './admin-auth.js';
import { validateFamilySession } from './_family-session.js';
const slugOk = s => /^[a-z0-9][a-z0-9-]{2,39}$/.test(s);
const uuidOk = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const webUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}};
const image=v=>typeof v==='string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length<=450000?v:'';
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
function profile(p={},privateView=false){
 return {invitation:p.invitation&&typeof p.invitation==='object'?{kind:str(p.invitation.kind,80),date:str(p.invitation.date,10),time:str(p.invitation.time,5),venue:str(p.invitation.venue,300),gifts:str(p.invitation.gifts,1000),music:str(p.invitation.music,1000),envelope:p.invitation.envelope===true}:undefined,petBio:p.petBio?.enabled?{enabled:true,visible:p.petBio.visible===true,about:(privateView||p.petBio.visible)?str(p.petBio.about,2000):'',fields:(privateView||p.petBio.visible)?Object.fromEntries(["breed","age","weight","birthday","likes","food","toy","fears","personality","story"].map(k=>[k,str(p.petBio.fields?.[k],300)])):{} }:undefined,linkLabel:str(p.linkLabel,80),name:str(p.name,120),role:str(p.role,120),company:str(p.company,120),city:str(p.city,120),bio:str(p.bio,1000),phone:str(p.phone,40),whatsapp:str(p.whatsapp,40),email:str(p.email,160),address:str(p.address,240),mediaUrl:(()=>{const u=webUrl(p.mediaUrl);if(!u)return '';try{const x=new URL(u);const youtube=x.hostname==='youtu.be'||x.hostname==='youtube.com'||x.hostname.endsWith('.youtube.com');const direct=/\.(mp4|webm|ogg|mov)(?:[?#].*)?$/i.test(x.pathname+x.search);return youtube||direct?u:'';}catch{return '';}})(),mediaType:p.mediaType==='image'?'image':'video',mediaImage:image(p.mediaImage),mediaPosition:['top','middle','link'].includes(p.mediaPosition)?p.mediaPosition:'top',mediaCropY:typeof p.mediaCropY==='number'&&Number.isFinite(p.mediaCropY)?Math.max(0,Math.min(100,Math.round(p.mediaCropY))):50,mediaAutoplay:p.mediaAutoplay!==false,mediaLoop:p.mediaLoop!==false,mediaSoundButton:p.mediaSoundButton!==false,photo:image(p.photo),avatarSize:typeof p.avatarSize==='number'&&Number.isFinite(p.avatarSize)?Math.max(50,Math.min(180,Math.round(p.avatarSize))):100,avatarOffsetY:typeof p.avatarOffsetY==='number'&&Number.isFinite(p.avatarOffsetY)?Math.max(-100,Math.min(100,Math.round(p.avatarOffsetY))):0,logo:image(p.logo),logoSize:typeof p.logoSize==='number'&&Number.isFinite(p.logoSize)?Math.max(30,Math.min(180,Math.round(p.logoSize))):100,logoOffsetY:typeof p.logoOffsetY==='number'&&Number.isFinite(p.logoOffsetY)?Math.max(-100,Math.min(100,Math.round(p.logoOffsetY))):0,cover:image(p.cover),shareImage:image(p.shareImage),accent:color(p.accent,'#38bdf8'),background:color(p.background,'#081426'),foreground:color(p.foreground,'#ffffff'),font:['modern','classic','rounded'].includes(p.font)?p.font:'modern',theme:['noite','claro','aurora','ouro'].includes(p.theme)?p.theme:'noite',motionEffect:['aurora','particles','neon','glass','cinematic','none'].includes(p.motionEffect)?p.motionEffect:'aurora',motionIntensity:['subtle','balanced','vivid'].includes(p.motionIntensity)?p.motionIntensity:'balanced',motionSpeed:['slow','normal','fast'].includes(p.motionSpeed)?p.motionSpeed:'normal',motionColor:color(p.motionColor,'#18d9ff'),banner:p.banner&&typeof p.banner==='object'?{type:['image','video','youtube'].includes(p.banner.type)?p.banner.type:'image',image:image(p.banner.image),url:webUrl(p.banner.url),link:webUrl(p.banner.link),height:Math.max(60,Math.min(200,Number(p.banner.height)||100)),crop:Math.max(0,Math.min(100,Number(p.banner.crop??50)||0)),position:['before','middle','after'].includes(p.banner.position)?p.banner.position:'before',enabled:p.banner.enabled===true}:null,links:Array.isArray(p.links)?p.links.slice(0,30).map(l=>({title:str(l?.title,100),description:str(l?.description,180),url:webUrl(l?.url),icon:str(l?.icon,24),iconImage:image(l?.iconImage)})).filter(l=>l.title&&l.url):[]};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const send=(status,data)=>res.status(status).json(data);
 try{
 const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').replace(/\/+$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return send(503,{error:'Serviço indisponível.'});
 const db=async(q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/homefin_virtual_cards?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const e=new Error('Falha no banco de cartões.');e.status=r.status;throw e;}return r.status===204?[]:await r.json();};
 if(req.method==='GET'||req.method==='HEAD'){
   if(req.query?.cardView==='nfc'){
     const token=str(req.query?.token,36);
     if(!uuidOk(token))return send(404,{error:'Etiqueta indisponível.'});
     const response=await fetch(url+'/rest/v1/homefin_nfc_tags?'+new URLSearchParams({token:'eq.'+token,select:'lost,card_id,family_id',limit:'1'}),{headers:{apikey:key,Authorization:'Bearer '+key}});
     if(!response.ok)return send(503,{error:'Serviço indisponível.'});
     const [tag]=await response.json();
     if(!tag)return send(404,{error:'Etiqueta indisponível.'});
     let next='https://meuslinkss.xyz/nfc/'+token+'?view=1';
     if(!tag.lost&&tag.card_id){const cards=await db({id:'eq.'+tag.card_id,family_id:'eq.'+tag.family_id,published:'eq.true',select:'slug',limit:'1'});if(cards.length&&slugOk(cards[0].slug))next='https://meuslinkss.xyz/'+cards[0].slug;}
     res.setHeader('Location',next);return res.status(302).end();
   }
   const slug=str(req.query?.slug,40);
   const action=req.query?.cardView;
   if(!slugOk(slug)||!['page','image','contact'].includes(action))return send(404,{error:'Cartão indisponível.'});
   const rows=await db({slug:'eq.'+slug,published:'eq.true',select:'slug,profile,updated_at',limit:'1'});
   if(!rows.length)return send(404,{error:'Cartão indisponível.'});
   const p=profile(rows[0].profile||{});
   if(action==='contact'){
     const escapeV=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
     const lines=['BEGIN:VCARD','VERSION:3.0','FN:'+escapeV(p.name),'N:'+escapeV(p.name)+';;;;'];
     if(p.company)lines.push('ORG:'+escapeV(p.company));
     if(p.role)lines.push('TITLE:'+escapeV(p.role));
     if(p.phone||p.whatsapp)lines.push('TEL;TYPE=CELL:'+escapeV(p.phone||p.whatsapp));
     if(p.email)lines.push('EMAIL;TYPE=INTERNET:'+escapeV(p.email));
     if(p.address||p.city)lines.push('ADR;TYPE=WORK:;;'+escapeV(p.address)+';'+escapeV(p.city)+';;;');
     lines.push('URL:https://meuslinkss.xyz/'+slug,'END:VCARD');
     res.setHeader('Content-Type','text/vcard; charset=utf-8');
     res.setHeader('Content-Disposition','inline; filename="'+slug+'.vcf"');
     res.setHeader('X-Content-Type-Options','nosniff');
     return res.status(200).send(lines.join('\r\n')+'\r\n');
   }
   const img=p.shareImage||p.photo||p.logo||p.cover;
   if(action==='image'){
     const m=img.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
     if(!m)return send(404,{error:'Imagem indisponível.'});
     res.setHeader('Content-Type','image/'+m[1]);res.setHeader('X-Content-Type-Options','nosniff');
     return res.status(200).send(Buffer.from(m[2],'base64'));
   }
   const origin='https://homefinapp.vercel.app';
   const canonical='https://meuslinkss.xyz/'+slug;
   const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
   const title=(p.linkLabel||'').trim()||p.name||'Cartão Virtual';
   const description=[p.role,p.company,p.bio].filter(Boolean).join(' · ').slice(0,220)||'Conheça meu cartão virtual e entre em contato.';
   const imageUrl=origin+'/c-image/'+slug+'?v='+encodeURIComponent(rows[0].updated_at||'');
   const tags='<title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(canonical)+'">'+(img?'<meta property="og:image" content="'+esc(imageUrl)+'"><meta property="og:image:alt" content="'+esc(title)+'">':'')+'<meta name="twitter:card" content="'+(img?'summary_large_image':'summary')+'"><meta name="twitter:title" content="'+esc(title)+'"><meta name="twitter:description" content="'+esc(description)+'">'+(img?'<meta name="twitter:image" content="'+esc(imageUrl)+'">':'');
   let html;
   try{
     const response=await fetch(origin+'/index.html',{signal:AbortSignal.timeout(5000)});
     if(!response.ok)throw Error('HTML indisponível');
     html=await response.text();
     if(!html.includes('id="root"')||!html.includes('</head>'))throw Error('HTML inválido');
     const initial=JSON.stringify({slug,profile:p}).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
     html=html.replace('</head>','<script type="application/json" id="homefin-public-card-data">'+initial+'</script></head>');
     html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i,'').replace(/<meta\s+name="description"[^>]*>/i,'').replace(/<link\b[^>]*rel="(?:manifest|apple-touch-icon)"[^>]*>/gi,'').replace('</head>',tags+'</head>');
   }catch{
     const next=canonical+'?view=1';
     html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+tags+'</head><body><a href="'+next+'">Abrir cartão</a><script>location.replace('+JSON.stringify(next)+')</script></body></html>';
   }
   res.setHeader('Content-Type','text/html; charset=utf-8');
   return res.status(200).send(html);
 }
 const b=req.body||{};
 if(typeof b.action==='string'&&b.action.startsWith('sos-independent-')){
 res.setHeader('Cache-Control','no-store');
 const hash=v=>createHash('sha256').update(v).digest('hex');
 const store=async(table,q={},method='GET',body)=>{
 const response=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('Independent SOS storage');
 return response.status===204?[]:await response.json();
 };
 try{
 if(['sos-independent-push-status','sos-independent-push-register','sos-independent-push-disable','sos-independent-push-test'].includes(b.action)){
 const secret=str(b.secret,64),deviceId=str(b.deviceId,36);
 if(!uuidOk(deviceId)||!/^[a-f0-9]{64}$/.test(secret))return send(401,{error:'Ativação inválida.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+deviceId,secret_hash:'eq.'+hash(secret),revoked_at:'is.null',select:'id,account_id',limit:'1'});
 if(!device)return send(401,{error:'Aparelho não autorizado.'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+device.account_id,enabled:'eq.true',select:'id',limit:'1'});
 if(!account)return send(403,{error:'Conta desativada.'});
 const table='homefin_sos_test_push_subscriptions',scope={device_id:'eq.'+device.id,account_id:'eq.'+account.id},providers=sosPushProviders();
 if(b.action==='sos-independent-push-status'){
 const [sub]=await store(table,{...scope,select:'enabled,kind,last_test_at',limit:'1'});
 return send(200,{success:true,registered:sub?.enabled===true,kind:sub?.enabled?sub.kind:null,lastTestAt:sub?.last_test_at||null,providers});
 }
 if(b.confirmed!==true)return send(400,{error:'Confirme a operação de notificações.'});
 if(b.action==='sos-independent-push-register'){
 const kind=b.kind,sub=normalizeSosPush(kind,b.subscription);
 if(!sub)return send(400,{error:'Inscrição inválida.'});
 if(!providers[kind])return send(503,{error:'Provedor de notificações ainda não configurado.'});
 const fingerprint=hash(kind+':'+(kind==='web'?sub.endpoint:sub.token));
 const [saved]=await store('rpc/homefin_sos_register_test_push',{},'POST',{p_device_id:device.id,p_account_id:account.id,p_kind:kind,p_subscription:sub,p_subscription_hash:fingerprint});
 if(!saved?.enabled)return send(409,{error:'Não foi possível confirmar a inscrição.'});
 return send(200,{success:true,registered:true,kind});
 }
 if(b.action==='sos-independent-push-disable'){
 await store(table,scope,'PATCH',{enabled:false,subscription:null,subscription_hash:null,updated_at:new Date().toISOString()});
 return send(200,{success:true,registered:false});
 }
 const [sub]=await store(table,{...scope,enabled:'eq.true',select:'kind',limit:'1'});
 if(!sub)return send(409,{error:'Ative as notificações deste aparelho primeiro.'});
 if(!providers[sub.kind])return send(503,{error:'Provedor de notificações ainda não configurado.'});
 const [claim]=await store('rpc/homefin_sos_claim_test_push',{},'POST',{p_device_id:device.id,p_account_id:account.id});
 if(!claim)return send(429,{error:'Aguarde um minuto entre testes ou reative as notificações.'});
 const result=await sendSosTestPush(claim.kind,claim.subscription);
 if(result.expired)await store(table,{...scope,subscription_hash:'eq.'+claim.subscription_hash},'PATCH',{enabled:false,subscription:null,subscription_hash:null,updated_at:new Date().toISOString()});
 if(!result.accepted)return send(502,{error:result.expired?'Inscrição expirada. Ative as notificações novamente.':'Provedor não aceitou o aviso. Confira a configuração.'});
 return send(200,{success:true,accepted:true,testOnly:true});
 }
 if(b.action.startsWith('sos-independent-admin-')){
 if(!await verifyAdminSession(req))return send(401,{error:'Sessão administrativa inválida.'});
 const fields='id,display_name,enabled,premium_until,created_at';
 if(b.action==='sos-independent-admin-sms-test'){
 if(b.confirmed!==true)return send(400,{error:'Confirme o envio de teste.'});
 const sid=process.env.TWILIO_ACCOUNT_SID,token=process.env.TWILIO_AUTH_TOKEN,from=process.env.TWILIO_SMS_FROM,to=process.env.TWILIO_SMS_TEST_TO;
 if(process.env.HOMEFIN_SMS_TEST_ENABLED!=='true'||!/^AC[a-f0-9]{32}$/i.test(sid||'')||!token||!/^\+[1-9]\d{7,14}$/.test(from||'')||!/^\+[1-9]\d{7,14}$/.test(to||''))return send(503,{error:'Teste SMS desativado ou configuração incompleta.'});
 const response=await fetch('https://api.twilio.com/2010-04-01/Accounts/'+sid+'/Messages.json',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(sid+':'+token).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({From:from,To:to,Body:'sms_appointment_reminders'}),signal:AbortSignal.timeout(8000)});
 if(!response.ok){const detail=await response.json().catch(()=>({}));const code=Number(detail.code);return send(502,{error:'Twilio recusou o SMS (HTTP '+response.status+(Number.isInteger(code)&&code>0?', código '+code:'')+'). Consulte o código no Twilio.'});}
 const result=await response.json();
 return send(200,{success:true,status:result.status,messageSid:result.sid});
 }
 if(b.action==='sos-independent-admin-list'){
 const accounts=await store('homefin_sos_accounts',{select:fields,order:'created_at.desc',limit:'100'});
 return send(200,{success:true,accounts});
 }
 if(b.action==='sos-independent-admin-create'){
 const name=str(b.name,120);
 if(!name||b.confirmed!==true)return send(400,{error:'Confirme o cadastro.'});
 const [account]=await store('homefin_sos_accounts',{select:fields},'POST',{display_name:name});
 return send(200,{success:true,account});
 }
 if(!uuidOk(b.accountId))return send(400,{error:'Usuário inválido.'});
 const scope={id:'eq.'+b.accountId}; 
 if(b.action==='sos-independent-admin-contacts'){
 const contacts=await store('homefin_sos_account_contacts',{account_id:'eq.'+b.accountId,select:'id,name,phone,verified_at',order:'created_at.asc',limit:'100'});
 return send(200,{success:true,contacts});
 }
 if(b.action==='sos-independent-admin-contact-add'){
 const name=str(b.name,120),phone=str(b.phone,16);
 if(!name||!/^\+[1-9]\d{7,14}$/.test(phone)||b.confirmed!==true)return send(400,{error:'Informe nome, telefone internacional e confirme o cadastro.'});
 const [account]=await store('homefin_sos_accounts',{...scope,enabled:'eq.true',select:'id',limit:'1'});
 if(!account)return send(404,{error:'Usuário ativo não encontrado.'});
 const [contact]=await store('homefin_sos_account_contacts',{select:'id,name,phone,verified_at'},'POST',{account_id:b.accountId,name,phone});
 return send(200,{success:true,contact});
 }
 if(b.action==='sos-independent-admin-contact-invite'){
 if(!uuidOk(b.contactId)||b.confirmed!==true)return send(400,{error:'Confirme o convite.'});
 const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+86400000).toISOString();
 const rows=await store('homefin_sos_account_contacts',{account_id:'eq.'+b.accountId,id:'eq.'+b.contactId,verified_at:'is.null',select:'id'},'PATCH',{invite_hash:hash(token),invite_expires_at:expiresAt});
 if(!rows.length)return send(404,{error:'Contato pendente não encontrado.'});
 return send(200,{success:true,token,expiresAt});
 }
 if(b.action==='sos-independent-admin-contact-revoke'){
 if(!uuidOk(b.contactId)||b.confirmed!==true)return send(400,{error:'Confirme a revogação da autorização.'});
 const rows=await store('homefin_sos_account_contacts',{account_id:'eq.'+b.accountId,id:'eq.'+b.contactId,select:'id'},'PATCH',{verified_at:null,invite_hash:null,invite_expires_at:null});
 return rows.length?send(200,{success:true}):send(404,{error:'Contato não encontrado.'});
 }
 if(b.action==='sos-independent-admin-contact-remove'){
 if(!uuidOk(b.contactId)||b.confirmed!==true)return send(400,{error:'Confirme a remoção.'});
 await store('homefin_sos_account_contacts',{account_id:'eq.'+b.accountId,id:'eq.'+b.contactId},'DELETE');
 return send(200,{success:true});
 }

 if(b.action==='sos-independent-admin-issue'){
 const [account]=await store('homefin_sos_accounts',{...scope,enabled:'eq.true',select:'id',limit:'1'});
 if(!account||b.confirmed!==true)return send(400,{error:'Confirme um usuário ativo.'});
 const code=randomBytes(16).toString('hex'),expiresAt=new Date(Date.now()+900000).toISOString();
 await store('homefin_sos_account_codes',{},'POST',{account_id:account.id,code_hash:hash(code),expires_at:expiresAt});
 return send(200,{success:true,code,expiresAt});
 }
 if(b.action==='sos-independent-admin-devices'){
 const devices=await store('homefin_sos_account_devices',{account_id:'eq.'+b.accountId,select:'id,name,created_at,revoked_at',order:'created_at.desc',limit:'100'});
 return send(200,{success:true,devices});
 }
 if(b.action==='sos-independent-admin-revoke'){
 if(!uuidOk(b.deviceId)||b.confirmed!==true)return send(400,{error:'Confirme a revogação.'});
 const rows=await store('homefin_sos_account_devices',{id:'eq.'+b.deviceId,account_id:'eq.'+b.accountId,revoked_at:'is.null',select:'id'},'PATCH',{revoked_at:new Date().toISOString()});
 return rows.length?send(200,{success:true}):send(404,{error:'Aparelho não encontrado.'});
 }
 }
 if(b.action==='sos-independent-contact-accept'){
 const token=str(b.token,64);
 if(!/^[a-f0-9]{64}$/.test(token)||b.consent!==true)return send(400,{error:'Convite ou autorização inválida.'});
 const rows=await store('homefin_sos_account_contacts',{invite_hash:'eq.'+hash(token),invite_expires_at:'gt.'+new Date().toISOString(),verified_at:'is.null',select:'id'},'PATCH',{verified_at:new Date().toISOString(),invite_hash:null,invite_expires_at:null});
 return rows.length?send(200,{success:true}):send(404,{error:'Convite inválido, expirado ou utilizado.'});
 }
 // Temporary check-in timer: test-only, no outbound alerts and no GPS.
 if(b.action.startsWith('sos-independent-check-')){
 const table='homefin_sos_safety_checks';
 const describe=(c,includeId=false)=>{
   if(!c)return null;
   const state=c.cancelled_at?'cancelled':c.checked_at?(Date.parse(c.checked_at)<=Date.parse(c.deadline)?'confirmed':'confirmed_late'):Date.parse(c.deadline)<=Date.now()?'overdue':'pending';
   return {...(includeId?{id:c.id,hasLink:!!c.token_hash}:{}),state,deadline:c.deadline,expires_at:c.expires_at,checked_at:c.checked_at||null,cancelled_at:c.cancelled_at||null};
 };
 const result=(c,extra={})=>send(200,{success:true,check:describe(c,true),serverNow:new Date().toISOString(),...extra});
 if(b.action==='sos-independent-check-public'){
   const token=str(b.token,64);
   if(!/^[a-f0-9]{64}$/.test(token))return send(404,{error:'Link indisponível.'});
   const [c]=await store(table,{token_hash:'eq.'+hash(token),expires_at:'gt.'+new Date().toISOString(),select:'*',limit:'1'});
   if(!c)return send(404,{error:'Link indisponível ou expirado.'});
   const [device]=await store('homefin_sos_account_devices',{id:'eq.'+c.device_id,account_id:'eq.'+c.account_id,revoked_at:'is.null',select:'id',limit:'1'});
   const [account]=await store('homefin_sos_accounts',{id:'eq.'+c.account_id,enabled:'eq.true',select:'id',limit:'1'});
   if(!device||!account)return send(404,{error:'Link indisponível.'});
   return send(200,{success:true,check:describe(c),serverNow:new Date().toISOString()});
 }
 if(!['sos-independent-check-latest','sos-independent-check-start','sos-independent-check-confirm','sos-independent-check-cancel','sos-independent-check-link'].includes(b.action))return send(400,{error:'Operação de segurança inválida.'});
 const secret=str(b.secret,64),deviceId=str(b.deviceId,36);
 if(!uuidOk(deviceId)||!/^[a-f0-9]{64}$/.test(secret))return send(401,{error:'Ativação inválida.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+deviceId,secret_hash:'eq.'+hash(secret),revoked_at:'is.null',select:'id,account_id',limit:'1'});
 if(!device)return send(401,{error:'Aparelho não autorizado.'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+device.account_id,enabled:'eq.true',select:'id',limit:'1'});
 if(!account)return send(403,{error:'Conta desativada.'});
 const owner={device_id:'eq.'+device.id,account_id:'eq.'+account.id};
 const now=new Date().toISOString(),scope={...owner,expires_at:'gt.'+now};
 if(b.action==='sos-independent-check-latest'){
   const [c]=await store(table,{...scope,select:'*',order:'created_at.desc',limit:'1'});
   return result(c);
 }
 if(b.action==='sos-independent-check-start'){
   if(b.confirmed!==true||!Number.isInteger(b.minutes)||b.minutes<5||b.minutes>120)return send(400,{error:'Confirme um prazo válido entre 5 e 120 minutos.'});
   const [open]=await store(table,{...scope,checked_at:'is.null',cancelled_at:'is.null',select:'id',limit:'1'});
   if(open)return send(409,{error:'Já existe um temporizador aguardando confirmação.'});
   await store(table,{...owner,expires_at:'lte.'+now},'DELETE');
   const deadline=new Date(Date.parse(now)+b.minutes*60000).toISOString();
   const expires=new Date(Date.parse(deadline)+24*3600000).toISOString();
   // Unique index prevents duplicate pending timers from concurrent requests.
   const [c]=await store(table,{select:'*'},'POST',{device_id:device.id,account_id:account.id,created_at:now,deadline,expires_at:expires});
   return result(c);
 }
 if(!uuidOk(b.checkId)||b.confirmed!==true)return send(400,{error:'Confirme a operação.'});
 const q={...scope,id:'eq.'+b.checkId,select:'*'};
 const [c]=await store(table,{...q,limit:'1'});
 if(!c)return send(404,{error:'Temporizador indisponível ou expirado.'});
 if(b.action==='sos-independent-check-link'){
   if(c.cancelled_at)return send(409,{error:'Temporizador cancelado.'});
   const token=randomBytes(32).toString('hex');
   const [updated]=await store(table,{...q,cancelled_at:'is.null'},'PATCH',{token_hash:hash(token)});
   if(!updated)return send(409,{error:'Temporizador indisponível.'});
   return result(updated,{token});
 }
 if(c.checked_at||c.cancelled_at)return result(c);
 const [updated]=await store(table,{...q,checked_at:'is.null',cancelled_at:'is.null'},'PATCH',
   b.action==='sos-independent-check-confirm'?{checked_at:now}:{cancelled_at:now});
 if(updated)return result(updated);
 const [current]=await store(table,{...scope,id:'eq.'+b.checkId,select:'*',limit:'1'});
 if(!current)return send(404,{error:'Temporizador indisponível.'});
 return result(current);
 }
 // Only explicitly enabled, active trips expose battery telemetry.
 const tripBattery=t=>t.battery_enabled===true?{enabled:true,level:Number.isInteger(t.battery_level)&&t.battery_level>=0&&t.battery_level<=100?t.battery_level:null,charging:typeof t.battery_charging==='boolean'?t.battery_charging:null,updated_at:t.battery_updated_at||null}:null;
 if(b.action==='sos-independent-trip-public'){
 const token=str(b.token,64);
 if(!/^[a-f0-9]{64}$/.test(token))return send(404,{error:'Link indisponível.'});
 const [trip]=await store('homefin_sos_trips',{token_hash:'eq.'+hash(token),expires_at:'gt.'+new Date().toISOString(),select:'*',limit:'1'});
 if(!trip)return send(404,{error:'Viagem encerrada ou expirada.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+trip.device_id,revoked_at:'is.null',select:'id',limit:'1'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+trip.account_id,enabled:'eq.true',select:'id',limit:'1'});
 if(!device||!account)return send(404,{error:'Link indisponível.'});
 if(trip.ended_at){
   if(trip.arrived_at)return send(200,{success:true,state:'arrived',arrived_at:trip.arrived_at});
   if(trip.notify_trip===true)return send(200,{success:true,state:'ended',ended_at:trip.ended_at});
   return send(404,{error:'Viagem encerrada ou expirada.'});
 }
 // Explicit public allowlist: never expose token hashes or account/device IDs.
 const position={latitude:trip.latitude,longitude:trip.longitude,accuracy:trip.accuracy,heading:trip.heading,speed:trip.speed,updated_at:trip.updated_at,created_at:trip.created_at,expires_at:trip.expires_at};
 const route=Array.isArray(trip.route_points)?trip.route_points.slice(0,1000):null;
 return send(200,{success:true,position,route,distance_m:Number.isFinite(trip.distance_m)?trip.distance_m:null,battery:tripBattery(trip),tripNotices:trip.notify_trip===true});
 }
 if(['sos-independent-trip-start','sos-independent-trip-update','sos-independent-trip-end','sos-independent-trip-state','sos-independent-trip-battery','sos-independent-trip-notices'].includes(b.action)){
 const secret=str(b.secret,64),deviceId=str(b.deviceId,36);
 if(!uuidOk(deviceId)||!/^[a-f0-9]{64}$/.test(secret))return send(401,{error:'Ativação inválida.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+deviceId,secret_hash:'eq.'+hash(secret),revoked_at:'is.null',select:'id,account_id',limit:'1'});
 if(!device)return send(401,{error:'Aparelho não autorizado.'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+device.account_id,enabled:'eq.true',select:'id',limit:'1'});
 if(!account)return send(403,{error:'Conta desativada.'});
 const now=new Date().toISOString();
 const scope={device_id:'eq.'+device.id,account_id:'eq.'+account.id,ended_at:'is.null'};
 if(b.action==='sos-independent-trip-notices'){
 const rows=await store('homefin_sos_trip_test_notices',{account_id:'eq.'+account.id,created_at:'gt.'+new Date(Date.now()-7*86400000).toISOString(),select:'id,device_id,kind,created_at,authorized_count',order:'created_at.desc',limit:'30'});
 return send(200,{success:true,notices:rows.map(n=>({id:n.id,kind:n.kind,created_at:n.created_at,authorized_count:n.authorized_count,own:n.device_id===device.id,testOnly:true}))});
 }
 if(b.action==='sos-independent-trip-start'){
 if(b.confirmed!==true)return send(400,{error:'Confirme o compartilhamento.'});
 const dest=b.destination,shareBattery=b.shareBattery===true,notifyTrip=b.notifyTrip===true;
 if(dest!=null&&(!Number.isFinite(dest.latitude)||Math.abs(dest.latitude)>90||!Number.isFinite(dest.longitude)||Math.abs(dest.longitude)>180))return send(400,{error:'Destino inválido.'});
 if(dest!=null){try{await store('homefin_sos_trips',{select:'destination_lat,destination_lng',limit:'0'});}catch{return send(503,{error:'Chegada automática ainda indisponível no servidor.'});}}
 if(shareBattery){try{await store('homefin_sos_trips',{select:'battery_enabled',limit:'0'});}catch{return send(503,{error:'Compartilhamento da bateria indisponível no servidor. Desmarque a opção para iniciar sem bateria.'});}}
 if(notifyTrip){try{await store('homefin_sos_trips',{select:'notify_trip',limit:'0'});await store('homefin_sos_trip_test_notices',{select:'id',limit:'0'});}catch{return send(503,{error:'Avisos de viagem ainda indisponíveis. Desmarque a opção para iniciar sem avisos.'});}}
 const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+4*3600000).toISOString();
 await store('homefin_sos_trips',scope,'PATCH',{ended_at:now});
 const [trip]=await store('homefin_sos_trips',{select:'id'},'POST',{device_id:device.id,account_id:account.id,token_hash:hash(token),expires_at:expiresAt,...(dest!=null?{destination_lat:dest.latitude,destination_lng:dest.longitude}:{}),...(shareBattery?{battery_enabled:true}:{}),...(notifyTrip?{notify_trip:true}:{})});
 return send(200,{success:true,id:trip.id,token,expiresAt,shareBattery,notifyTrip});
 }
 if(!uuidOk(b.tripId))return send(400,{error:'Viagem inválida.'});
 if(b.action==='sos-independent-trip-state'){
 const [trip]=await store('homefin_sos_trips',{id:'eq.'+b.tripId,device_id:'eq.'+device.id,account_id:'eq.'+account.id,select:'*',limit:'1'});
 if(!trip)return send(404,{error:'Viagem indisponível.'});
 const state=Date.parse(trip.expires_at)<=Date.now()?'expired':trip.arrived_at?'arrived':trip.ended_at?'ended':'active';
 return send(200,{success:true,state,arrived_at:state==='arrived'?trip.arrived_at:null,arrivalPending:state==='active'&&!!trip.arrival_candidate_at,battery:state==='active'?tripBattery(trip):null});
 }
 const q={...scope,id:'eq.'+b.tripId,select:'id'};
 if(b.action==='sos-independent-trip-battery'){
 if(!Number.isInteger(b.level)||b.level<0||b.level>100||(b.charging!=null&&typeof b.charging!=='boolean'))return send(400,{error:'Leitura da bateria inválida.'});
 // Independent telemetry: do not modify GPS timestamps or arrival detection.
 const rows=await store('homefin_sos_trips',{...q,select:'*',expires_at:'gt.'+now,battery_enabled:'eq.true'},'PATCH',{battery_level:b.level,battery_charging:typeof b.charging==='boolean'?b.charging:null,battery_updated_at:now});
 if(!rows.length)return send(404,{error:'Compartilhamento de bateria indisponível ou encerrado.'});
 return send(200,{success:true,battery:tripBattery(rows[0])});
 }
 if(b.action==='sos-independent-trip-end'){
 await store('homefin_sos_trips',q,'PATCH',{ended_at:now,latitude:null,longitude:null,accuracy:null,heading:null,speed:null});
 return send(200,{success:true});
 }
 const p=b.location;
 if(!p||!Number.isFinite(p.latitude)||Math.abs(p.latitude)>90||!Number.isFinite(p.longitude)||Math.abs(p.longitude)>180||!Number.isFinite(p.accuracy)||p.accuracy<0||p.accuracy>1000)return send(400,{error:'GPS indisponível ou impreciso.'});
 const rows=await store('homefin_sos_trips',{...q,select:'*',expires_at:'gt.'+now},'PATCH',{latitude:p.latitude,longitude:p.longitude,accuracy:p.accuracy,heading:Number.isFinite(p.heading)&&p.heading>=0&&p.heading<360?p.heading:null,speed:Number.isFinite(p.speed)&&p.speed>=0?p.speed:null,updated_at:now});
 if(!rows.length)return send(404,{error:'Viagem encerrada ou expirada.'});
 return send(200,{success:true,arrived:!!rows[0].arrived_at,arrivalPending:!!rows[0].arrival_candidate_at});
 }
 if(b.action==='sos-independent-test-public'){
 const token=str(b.token,64);
 if(!/^[a-f0-9]{64}$/.test(token))return send(404,{error:'Link indisponível.'});
 const [event]=await store('homefin_sos_test_events',{tracking_hash:'eq.'+hash(token),tracking_expires_at:'gt.'+new Date().toISOString(),ended_at:'is.null',select:'account_id,device_id,created_at,latitude,longitude,accuracy,tracking_expires_at',limit:'1'});
 if(!event)return send(404,{error:'Link expirado ou encerrado.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+event.device_id,revoked_at:'is.null',select:'id'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+event.account_id,enabled:'eq.true',select:'id'});
 if(!device||!account)return send(404,{error:'Link indisponível.'});
 return send(200,{success:true,event:{created_at:event.created_at,latitude:event.latitude,longitude:event.longitude,accuracy:event.accuracy,expires_at:event.tracking_expires_at}});
 }
 if(['sos-independent-test-status','sos-independent-test-event','sos-independent-test-link','sos-independent-test-end'].includes(b.action)){
 const secret=str(b.secret,64),deviceId=str(b.deviceId,36);
 if(!uuidOk(deviceId)||!/^[a-f0-9]{64}$/.test(secret))return send(401,{error:'Ativação inválida.'});
 const [device]=await store('homefin_sos_account_devices',{id:'eq.'+deviceId,secret_hash:'eq.'+hash(secret),revoked_at:'is.null',select:'id,account_id',limit:'1'});
 if(!device)return send(401,{error:'Aparelho não autorizado.'});
 const [account]=await store('homefin_sos_accounts',{id:'eq.'+device.account_id,enabled:'eq.true',select:'id',limit:'1'});
 if(!account)return send(403,{error:'Conta desativada.'});
 const contacts=await store('homefin_sos_account_contacts',{account_id:'eq.'+account.id,verified_at:'not.is.null',select:'id'});
 const q={account_id:'eq.'+account.id,device_id:'eq.'+device.id,select:'id,created_at,authorized_count,accuracy',order:'created_at.desc',limit:'20'};
 if(['sos-independent-test-link','sos-independent-test-end'].includes(b.action)){
 if(!uuidOk(b.eventId)||b.confirmed!==true)return send(400,{error:'Confirme a operação.'});
 const token=randomBytes(32).toString('hex');
 const ending=b.action==='sos-independent-test-end';
 const rows=await store('homefin_sos_test_events',{id:'eq.'+b.eventId,device_id:'eq.'+device.id,account_id:'eq.'+account.id,ended_at:'is.null',select:'id'},'PATCH',ending?{ended_at:new Date().toISOString(),tracking_hash:null}:{tracking_hash:hash(token),tracking_expires_at:new Date(Date.now()+3600000).toISOString()});
 if(!rows.length)return send(404,{error:'Simulação indisponível.'});
 return send(200,ending?{success:true}:{success:true,token});
 }
 if(b.action==='sos-independent-test-status')return send(200,{success:true,authorizedCount:contacts.length,events:await store('homefin_sos_test_events',q)});
 if(b.confirmed!==true||!uuidOk(b.requestId))return send(400,{error:'Confirme a simulação.'});
 const [existing]=await store('homefin_sos_test_events',{...q,request_id:'eq.'+b.requestId,limit:'1'});
 if(existing)return send(200,{success:true,event:existing});
 const [recent]=await store('homefin_sos_test_events',{...q,created_at:'gt.'+new Date(Date.now()-10000).toISOString(),limit:'1'});
 if(recent)return send(429,{error:'Aguarde 10 segundos entre simulações.'});
 const p=b.location;const valid=p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180&&Number.isFinite(p.accuracy)&&p.accuracy>=0;
 const [event]=await store('homefin_sos_test_events',{select:'id,created_at,authorized_count,accuracy'},'POST',{account_id:account.id,device_id:device.id,request_id:b.requestId,latitude:valid?p.latitude:null,longitude:valid?p.longitude:null,accuracy:valid?p.accuracy:null,authorized_count:contacts.length});
 return send(200,{success:true,event});
 }
 if(b.action==='sos-independent-activate'){
 const code=str(b.code,64).toLowerCase(),name=str(b.deviceName,120);
 if(!/^[a-f0-9]{32}$/.test(code)||!name||b.consent!==true)return send(400,{error:'Informe o código, nome do aparelho e autorização.'});
 const secret=randomBytes(32).toString('hex');
 const [device]=await store('rpc/homefin_activate_independent_sos',{},'POST',{p_code_hash:hash(code),p_secret_hash:hash(secret),p_name:name});
 if(!device)return send(401,{error:'Código inválido, utilizado ou expirado.'});
 return send(200,{success:true,deviceId:device.device_id,accountId:device.account_id,deviceName:device.device_name,secret});
 }
 return send(400,{error:'Operação SOS independente inválida.'});
 }catch{return send(503,{error:'Serviço SOS independente indisponível.'});}
 }

 if(['sos-admin-device-list','sos-admin-device-revoke'].includes(b.action)){
 if(!await verifyAdminSession(req))return send(401,{error:'Sessão administrativa inválida.'});
 const familyId=str(b.familyId,100);
 if(!familyId)return send(400,{error:'Família inválida.'});
 const revoke=b.action==='sos-admin-device-revoke';
 if(revoke&&(!uuidOk(b.deviceId)||b.confirmed!==true))return send(400,{error:'Confirme a revogação.'});
 const q={family_id:'eq.'+familyId,standalone_enabled:'eq.true',select:'id,name,created_at',...(revoke?{id:'eq.'+b.deviceId}:{order:'created_at.desc',limit:'100'})};
 const response=await fetch(url+'/rest/v1/homefin_sos_devices?'+new URLSearchParams(q),{method:revoke?'PATCH':'GET',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(revoke?{body:JSON.stringify({standalone_enabled:false})}:{})});
 if(!response.ok)return send(503,{error:'Gerenciamento SOS indisponível.'});
 const devices=await response.json();
 if(revoke&&!devices.length)return send(404,{error:'Autorização não encontrada.'});
 return send(200,revoke?{success:true}:{devices});
 }

 if(b.action==='sos-enrollment-activate'){
 res.setHeader('Cache-Control','no-store');
 const code=typeof b.code==='string'?b.code.trim().toLowerCase():'';
 if(!/^[a-f0-9]{32}$/.test(code)||b.consent!==true)return send(400,{error:'Informe o código e confirme a autorização SOS.'});
 const secret=globalThis.crypto.randomUUID();
 const hash=v=>createHash('sha256').update(v).digest('hex');
 const response=await fetch(url+'/rest/v1/rpc/homefin_activate_sos_device',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_code_hash:hash(code),p_secret_hash:hash(secret)})});
 if(!response.ok)return send(503,{error:'Ativação SOS indisponível.'});
 const rows=await response.json();
 const device=Array.isArray(rows)?rows[0]:null;
 if(!device)return send(403,{error:'Código inválido, expirado ou já utilizado.'});
 return send(200,{success:true,deviceId:device.device_id,familyId:device.family_id,deviceName:device.device_name,secret});
 }

 if(b.action==='sos-enrollment-issue'){
 if(!await verifyAdminSession(req))return send(401,{error:'Sessão administrativa inválida.'});
 const familyId=str(b.familyId,100),deviceName=str(b.deviceName,100);
 if(!/^[a-z0-9][a-z0-9-]{0,99}$/.test(familyId)||!deviceName||b.confirmed!==true)return send(400,{error:'Confirme a família e o aparelho.'});
 const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
 const family=await fetch(url+'/rest/v1/homefin_data?'+new URLSearchParams({family_id:'eq.'+familyId,select:'family_id',limit:'1'}),{headers});
 if(!family.ok||!(await family.json()).length)return send(404,{error:'Família indisponível.'});
 const code=randomBytes(16).toString('hex'),expiresAt=new Date(Date.now()+900000).toISOString();
 const response=await fetch(url+'/rest/v1/homefin_sos_enrollment',{method:'POST',headers,body:JSON.stringify({family_id:familyId,device_name:deviceName,code_hash:createHash('sha256').update(code).digest('hex'),expires_at:expiresAt})});
 if(!response.ok)return send(503,{error:'Não foi possível emitir autorização.'});
 res.setHeader('Cache-Control','no-store');
 return send(200,{code,expiresAt});
 }

 if(['native-push-register','native-push-remove'].includes(b.action)){
 const familyId=str(b.familyId,100);
 if(!familyId||!(await validateFamilySession(req,familyId)).valid)return send(401,{error:'Sessão inválida.'});
 if(typeof b.token!=='string'||b.token.length<20||b.token.length>4096||!/^[A-Za-z0-9_:\-]+$/.test(b.token))return send(400,{error:'Token inválido.'});
 const registering=b.action==='native-push-register';
 const q=registering?{on_conflict:'token'}:{token:'eq.'+b.token,family_id:'eq.'+familyId};
 const response=await fetch(url+'/rest/v1/homefin_native_push_tokens?'+new URLSearchParams(q),{method:registering?'POST':'DELETE',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:registering?'resolution=merge-duplicates,return=minimal':'return=minimal'},...(registering?{body:JSON.stringify({token:b.token,family_id:familyId,updated_at:new Date().toISOString()})}:{})});
 if(!response.ok)return send(503,{error:'Cadastro de notificações indisponível.'});
 return send(200,{success:true});
 }

 if(typeof b.action==='string'&&b.action.startsWith('protection-')){
 const store=async(table,q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('Protection storage');return response.status===204?[]:await response.json();};
 const links=(q,m,v)=>store('homefin_protection_links',q,m,v),contacts=(q,m,v)=>store('homefin_protection_contacts',q,m,v);
 if(b.action==='protection-admin-settings'){
 if(!verifyAdminSession(req))return send(401,{error:'Sessão administrativa inválida.'});
 const familyId=str(b.familyId,100);if(!familyId)return send(400,{error:'Família inválida.'});
 const q={family_id:'eq.'+familyId};
 if(typeof b.tripsEnabled==='boolean'){
 const response=await fetch(url+'/rest/v1/homefin_protection_settings?on_conflict=family_id',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({family_id:familyId,trips_enabled:b.tripsEnabled})});if(!response.ok)throw Error('Protection settings');
 }
 const [setting]=await store('homefin_protection_settings',{...q,select:'trips_enabled',limit:'1'});return send(200,{tripsEnabled:setting?.trips_enabled!==false});
 }
 const now=new Date().toISOString();
 const active={ended_at:'is.null',expires_at:'gt.'+now};
 if(b.action==='protection-public'){
 if(!uuidOk(b.token))return send(404,{error:'Link indisponível.'});
 const [row]=await links({token:'eq.'+b.token,...active,limit:'1',select:'id,kind,name,destination,sos_id,family_id,latitude,longitude,accuracy,speed,updated_at,created_at,expires_at,arrived,distance_m,arrived_at,battery_percent,checkin_at,checkin_due_at'});
 if(!row)return send(404,{error:'Compartilhamento encerrado ou expirado.'});
 if(row.kind==='sos'){const [event]=await store('homefin_sos_events',{id:'eq.'+row.sos_id,family_id:'eq.'+row.family_id,select:'resolved_at',limit:'1'});if(!event||event.resolved_at)return send(404,{error:'Emergência encerrada.'});}
 const {family_id,sos_id,id,...safe}=row;const points=row.kind==='trip'?await store('homefin_protection_points',{link_id:'eq.'+id,select:'latitude,longitude,created_at',order:'created_at.desc',limit:'300'}):[];return send(200,{...safe,points:points.reverse()});
 }
 const digest=async value=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
 let familyId=str(b.familyId,100),nativeScope={};
 if(b.action==='protection-update'&&uuidOk(b.nativeSecret)&&uuidOk(b.id)){
 const hash=await digest(b.nativeSecret);const [trip]=await links({id:'eq.'+b.id,native_secret_hash:'eq.'+hash,...active,kind:'eq.trip',arrived:'eq.false',select:'family_id',limit:'1'});if(!trip)return send(403,{error:'Credencial de viagem inválida ou expirada.'});familyId=trip.family_id;nativeScope={native_secret_hash:'eq.'+hash};
 }else if(!(await validateFamilySession(req,familyId)).valid)return send(401,{error:'Sessão inválida.'});
 const scope={family_id:'eq.'+familyId};
 if(b.action==='protection-native-enable'){if(!uuidOk(b.id)||b.consent!==true)return send(400,{error:'Autorização necessária.'});const secret=globalThis.crypto.randomUUID();const rows=await links({...scope,id:'eq.'+b.id,...active,kind:'eq.trip',arrived:'eq.false'},'PATCH',{native_secret_hash:await digest(secret)});return rows.length?send(200,{secret}):send(404,{error:'Viagem indisponível.'});}
 if(b.action==='protection-native-disable'&&uuidOk(b.id)){await links({...scope,id:'eq.'+b.id},'PATCH',{native_secret_hash:null});return send(200,{success:true});}
 if(b.action==='protection-contacts')return send(200,{contacts:await contacts({...scope,select:'id,name,phone',limit:'50'})});
 if(b.action==='protection-contact-add'){const name=str(b.name,100),phone=str(b.phone,20).replace(/\D/g,'');if(!name||! /^[1-9][0-9]{9,14}$/.test(phone))return send(400,{error:'Informe nome e telefone internacional.'});return send(200,{contact:(await contacts({},'POST',{family_id:familyId,name,phone}))[0]});}
 if(b.action==='protection-contact-delete'&&uuidOk(b.id)){await contacts({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 if(b.action==='protection-list')return send(200,{links:await links({...scope,select:'id,token,kind,name,destination,created_at,expires_at,ended_at,arrived,updated_at,checkin_at,checkin_due_at',order:'created_at.desc',limit:'50'})});
 if(b.action==='protection-create'){
 if(b.kind==='trip'){const [setting]=await store('homefin_protection_settings',{...scope,select:'trips_enabled',limit:'1'});if(setting?.trips_enabled===false)return send(403,{error:'Novas viagens desativadas para esta família.'});}
 if(b.consent!==true||!['trip','sos'].includes(b.kind))return send(400,{error:'Autorização necessária.'});
 let name=str(b.name,100),position={},sosId=null;if(b.kind==='trip'&&(b.targetLatitude!=null||b.targetLongitude!=null)){if(!Number.isFinite(b.targetLatitude)||!Number.isFinite(b.targetLongitude)||Math.abs(b.targetLatitude)>90||Math.abs(b.targetLongitude)>180)return send(400,{error:'Destino inválido.'});position={target_latitude:b.targetLatitude,target_longitude:b.targetLongitude};}
 if(b.kind==='sos'&&!uuidOk(b.externalSecret))return send(403,{error:'Somente o emissor pode autorizar o compartilhamento externo.'});
 if(b.kind==='sos'){if(!uuidOk(b.sosId))return send(400,{error:'SOS inválido.'});const [e]=await store('homefin_sos_events',{...scope,id:'eq.'+b.sosId,external_secret_hash:'eq.'+await digest(b.externalSecret),resolved_at:'is.null',limit:'1'});if(!e)return send(404,{error:'SOS indisponível.'});name=e.sender_name;sosId=e.id;position={latitude:e.latitude,longitude:e.longitude,updated_at:e.location_at||e.created_at};}
 if(!name)return send(400,{error:'Informe seu nome.'});
 const minutes=[30,60,240,480].includes(b.minutes)?b.minutes:60;
 const [row]=await links({},'POST',{family_id:familyId,kind:b.kind,name,destination:str(b.destination,200),sos_id:sosId,...(b.kind==='trip'&&[15,30,60].includes(b.checkinMinutes)?{checkin_minutes:b.checkinMinutes,checkin_due_at:new Date(Date.now()+b.checkinMinutes*60000).toISOString()}:{}),expires_at:new Date(Date.now()+minutes*60000).toISOString(),...position});const {native_secret_hash,...safeLink}=row;return send(200,{link:safeLink});
 }
 if(!uuidOk(b.id))return send(400,{error:'Link inválido.'});
 if(b.action==='protection-checkin'){const filter={...scope,id:'eq.'+b.id,...active,kind:'eq.trip',arrived:'eq.false'};const [row]=await links({...filter,limit:'1'});if(!row)return send(404,{error:'Viagem indisponível.'});const [updated]=await links(filter,'PATCH',{checkin_at:now,checkin_due_at:row.checkin_minutes?new Date(Date.now()+row.checkin_minutes*60000).toISOString():null});if(!updated)return send(404,{error:'Viagem encerrada.'});const {native_secret_hash,...safeLink}=updated;return send(200,{link:safeLink});}
 if(b.action==='protection-end'){await links({...scope,id:'eq.'+b.id,...active},'PATCH',{ended_at:now,native_secret_hash:null});return send(200,{success:true});}
 if(b.action==='protection-arrive'){await links({...scope,id:'eq.'+b.id,...active,kind:'eq.trip'},'PATCH',{arrived:true,arrived_at:now,native_secret_hash:null});return send(200,{success:true});}
 if(b.action==='protection-update'){if(b.consent!==true||!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude)||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180)return send(400,{error:'Localização inválida.'});const filter={...scope,...nativeScope,id:'eq.'+b.id,...active,kind:'eq.trip',arrived:'eq.false'};const [prior]=await links({...filter,limit:'1'});if(!prior)return send(404,{error:'Compartilhamento encerrado.'});if(prior.updated_at&&Date.now()-Date.parse(prior.updated_at)<4000)return send(200,{success:true});const rad=x=>x*Math.PI/180;let delta=0;if(Number.isFinite(prior.latitude)&&Number.isFinite(prior.longitude)){const a=Math.sin(rad(b.latitude-prior.latitude)/2)**2+Math.cos(rad(prior.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-prior.longitude)/2)**2;delta=6371000*2*Math.asin(Math.sqrt(Math.min(1,a)));}const accurate=Number.isFinite(b.accuracy)&&b.accuracy<=100&&b.accuracy>=0;const elapsed=prior.updated_at?Math.max(1,(Date.now()-Date.parse(prior.updated_at))/1000):1;if(!accurate||delta<Math.max(10,b.accuracy||0)||delta/elapsed>80)delta=0;let arrival={};if(Number.isFinite(prior.target_latitude)&&Number.isFinite(prior.target_longitude)){const a=Math.sin(rad(b.latitude-prior.target_latitude)/2)**2+Math.cos(rad(prior.target_latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-prior.target_longitude)/2)**2;const d=6371000*2*Math.asin(Math.sqrt(Math.min(1,a)));const count=accurate&&b.accuracy<=50&&d+b.accuracy<=150?Math.min(3,(elapsed<=60?(prior.arrival_near_count||0):0)+1):0;arrival={arrival_near_count:count,...(count===3?{arrived:true,arrived_at:now,native_secret_hash:null}:{})};} const rows=await links({...filter,updated_at:prior.updated_at?'eq.'+prior.updated_at:'is.null'},'PATCH',{latitude:b.latitude,longitude:b.longitude,accuracy:Number.isFinite(b.accuracy)&&b.accuracy>=0?b.accuracy:null,speed:Number.isFinite(b.speed)&&b.speed>=0?b.speed:null,updated_at:now,distance_m:(prior.distance_m||0)+delta,...arrival,...(Number.isInteger(b.battery)&&b.battery>=0&&b.battery<=100?{battery_percent:b.battery}:{})});if(rows.length&&accurate)await store('homefin_protection_points',{},'POST',{link_id:b.id,latitude:b.latitude,longitude:b.longitude});return rows.length?send(200,{success:true,arrived:rows[0].arrived===true}):send(404,{error:'Compartilhamento encerrado.'});}
 return send(400,{error:'Operação inválida.'});
 }

 if(b.action==='invite-rsvp'){
 if(!uuidOk(b.token)||!slugOk(b.slug)||!['confirmed','declined'].includes(b.status))return send(400,{error:'Resposta inválida.'});
 const [card]=await db({slug:'eq.'+b.slug,published:'eq.true',select:'id,family_id,profile',limit:'1'});if(!card?.profile?.invitation)return send(404,{error:'Convite indisponível.'});
 const q=new URLSearchParams({id:'eq.'+b.token,invite_id:'eq.'+card.id,family_id:'eq.'+card.family_id,select:'status'});
 const response=await fetch(url+'/rest/v1/homefin_invite_guests?'+q,{method:'PATCH',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({status:b.status})});if(!response.ok)return send(503,{error:'Não foi possível registrar a resposta.'});const rows=await response.json();return rows.length?send(200,{success:true}):send(404,{error:'Link individual inválido.'});
 }
 if(typeof b.action==='string'&&b.action.startsWith('nfc-')){
 const tags=async(q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/homefin_nfc_tags?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('NFC database');return r.status===204?[]:await r.json();};
 if(['nfc-public','nfc-report'].includes(b.action)){
 if(!uuidOk(b.token))return send(404,{error:'Etiqueta indisponível.'});
 const scope={token:'eq.'+b.token,lost:'eq.true'};
 if(b.action==='nfc-public'){const rows=await tags({token:'eq.'+b.token,select:'*',limit:'1'});const t=rows[0];if(!t)return send(404,{error:'Etiqueta indisponível.'});if(t.lost)return send(200,{name:t.category==='child'||t.category==='senior'?'Pessoa que precisa de ajuda':t.name,category:t.category||'object',contact:t.contact||''});if(t.card_id){const cards=await db({id:'eq.'+t.card_id,family_id:'eq.'+t.family_id,published:'eq.true',select:'slug',limit:'1'});if(cards.length)return send(200,{cardSlug:cards[0].slug});}return send(404,{error:'Etiqueta em modo normal, sem cartão publicado vinculado.'});}
 if(b.consent!==true||typeof b.latitude!=='number'||typeof b.longitude!=='number'||!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude)||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180)return send(400,{error:'Localização inválida ou não autorizada.'});
 const now=new Date();const rows=await tags({...scope,or:'(reported_at.is.null,reported_at.lt.'+new Date(now.getTime()-60000).toISOString()+')'},'PATCH',{latitude:b.latitude,longitude:b.longitude,accuracy:typeof b.accuracy==='number'&&Number.isFinite(b.accuracy)&&b.accuracy>=0?b.accuracy:null,reported_at:now.toISOString()});if(!rows.length)return send(429,{error:'Etiqueta indisponível ou envio recente. Aguarde um minuto.'});
 try{
 const publicKey=process.env.VAPID_PUBLIC_KEY,privateKey=process.env.VAPID_PRIVATE_KEY;
 if(publicKey&&privateKey){
 const push=(await import('web-push')).default;
 const q=new URLSearchParams({family_id:'eq.'+rows[0].family_id,user_type:'eq.family',select:'endpoint,subscription',limit:'100'});
 const response=await fetch(url+'/rest/v1/homefin_push_subscriptions?'+q,{headers:{apikey:key,Authorization:'Bearer '+key}});
 if(response.ok){const subscriptions=await response.json();await Promise.allSettled(subscriptions.map(async item=>{try{await push.sendNotification(typeof item.subscription==='string'?JSON.parse(item.subscription):item.subscription,JSON.stringify({title:'HomeFin · Proteção Familiar',body:'Uma localização autorizada foi recebida. Abra o HomeFin para consultar.',url:'/#/family-protection',tag:'homefin-nfc-recovery'}),{TTL:300,timeout:5000,vapidDetails:{subject:'https://homefinapp.vercel.app',publicKey,privateKey}});}catch(e){if(e.statusCode===404||e.statusCode===410){await fetch(url+'/rest/v1/homefin_push_subscriptions?'+new URLSearchParams({family_id:'eq.'+rows[0].family_id,endpoint:'eq.'+item.endpoint}),{method:'DELETE',headers:{apikey:key,Authorization:'Bearer '+key}});}}}));}
 }
 }catch(e){console.error('NFC push delivery failed');}
 await notifyAndroidFamily(rows[0].family_id,'HomeFin · Proteção Familiar');
 return send(200,{success:true});
 }
 let familyId=str(b.familyId,100);let sosOnlyDevice=null;
 if(b.action==='nfc-sos-send'&&b.sosOnly===true){
 if(!uuidOk(b.deviceId)||!uuidOk(b.deviceSecret))return send(401,{error:'Aparelho não autorizado.'});
 const response=await fetch(url+'/rest/v1/homefin_sos_devices?'+new URLSearchParams({id:'eq.'+b.deviceId,secret_hash:'eq.'+createHash('sha256').update(b.deviceSecret).digest('hex'),standalone_enabled:'eq.true',select:'id,name,family_id',limit:'1'}),{headers:{apikey:key,Authorization:'Bearer '+key}});
 if(!response.ok)return send(503,{error:'Validação SOS indisponível.'});
 [sosOnlyDevice]=await response.json();
 if(!sosOnlyDevice)return send(403,{error:'Autorização SOS revogada ou inválida.'});
 familyId=sosOnlyDevice.family_id;
 }else{const session=await validateFamilySession(req,familyId);if(!session.valid)return send(401,{error:'Sessão inválida.'});}
 const scope={family_id:'eq.'+familyId};
 if(['nfc-sos-device-list','nfc-sos-device-create','nfc-sos-device-delete'].includes(b.action)){
 const devices=async(q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_sos_devices?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('SOS device storage');return response.status===204?[]:await response.json();};
 if(b.action==='nfc-sos-device-list')return send(200,{devices:await devices({...scope,select:'id,name,created_at',limit:'100'})});
 if(b.action==='nfc-sos-device-delete'){if(!uuidOk(b.id))return send(400,{error:'Aparelho inválido.'});await devices({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 const name=str(b.name,100);if(!name||b.consent!==true)return send(400,{error:'Confirme o cadastro deste aparelho.'});
 if((await devices({...scope,select:'id',limit:'100'})).length>=100)return send(400,{error:'Limite de aparelhos atingido.'});
 const secret=globalThis.crypto.randomUUID();const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))),x=>x.toString(16).padStart(2,'0')).join('');
 const [device]=await devices({},'POST',{family_id:familyId,name,secret_hash:hash});return send(200,{id:device.id,secret});
 }
 if(['nfc-sos-send','nfc-sos-list','nfc-sos-resolve','nfc-sos-receipts','nfc-sos-ack'].includes(b.action)){
 const sos=async(q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_sos_events?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('SOS storage');return await response.json();};
 if(['nfc-sos-receipts','nfc-sos-ack'].includes(b.action)){
 if(!uuidOk(b.sosId))return send(400,{error:'Alerta inválido.'});
 const [event]=await sos({...scope,id:'eq.'+b.sosId,limit:'1'});if(!event)return send(404,{error:'Alerta indisponível.'});
 const receiptScope={...scope,sos_id:'eq.'+event.id};
 const receipts=async(q,method='GET',body,prefer='return=representation')=>{const response=await fetch(url+'/rest/v1/homefin_sos_receipts?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:prefer},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('SOS receipts storage');return response.status===204?[]:await response.json();};
 if(b.action==='nfc-sos-receipts')return send(200,{receipts:await receipts({...receiptScope,select:'device_id,device_name,received_at,viewed_at,helping_at',order:'received_at.asc',limit:'100'})});
 if(!uuidOk(b.deviceId)||!uuidOk(b.deviceSecret)||!['received','viewed','helping'].includes(b.status))return send(400,{error:'Confirmação inválida.'});
 const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.deviceSecret))),x=>x.toString(16).padStart(2,'0')).join('');
 const response=await fetch(url+'/rest/v1/homefin_family_gps?'+new URLSearchParams({...scope,id:'eq.'+b.deviceId,secret_hash:'eq.'+hash,select:'id,name',limit:'1'}),{headers:{apikey:key,Authorization:'Bearer '+key}});
 if(!response.ok)return send(503,{error:'Validação indisponível.'});let [device]=await response.json();if(!device){const independent=await fetch(url+'/rest/v1/homefin_sos_devices?'+new URLSearchParams({...scope,id:'eq.'+b.deviceId,secret_hash:'eq.'+hash,select:'id,name',limit:'1'}),{headers:{apikey:key,Authorization:'Bearer '+key}});if(!independent.ok)return send(503,{error:'Validação indisponível.'});[device]=await independent.json();}if(!device)return send(403,{error:'Aparelho não cadastrado.'});
 const now=new Date().toISOString();const q={...receiptScope,device_id:'eq.'+device.id};
 await receipts({on_conflict:'sos_id,device_id'},'POST',{family_id:familyId,sos_id:event.id,device_id:device.id,device_name:device.name},'resolution=ignore-duplicates,return=minimal');
 if(b.status==='viewed'||b.status==='helping')await receipts({...q,viewed_at:'is.null'},'PATCH',{viewed_at:now});
 if(b.status==='helping')await receipts({...q,helping_at:'is.null'},'PATCH',{helping_at:now});
 return send(200,{success:true});
 }
 if(b.action==='nfc-sos-list')return send(200,{events:(await sos({...scope,order:'created_at.desc',limit:'100'})).map(({external_secret_hash,...event})=>event)});
 if(b.action==='nfc-sos-resolve'){if(!uuidOk(b.id))return send(400,{error:'Alerta inválido.'});await sos({...scope,id:'eq.'+b.id,resolved_at:'is.null'},'PATCH',{resolved_at:new Date().toISOString()});return send(200,{success:true});}
 const name=sosOnlyDevice?sosOnlyDevice.name:str(b.name,100);if(!name||b.confirmed!==true)return send(400,{error:'Confirme o pedido de ajuda.'});
 const recent=await sos({...scope,created_at:'gte.'+new Date(Date.now()-15000).toISOString(),sender_name:'eq.'+name,limit:'1'});if(recent.length)return send(429,{error:'Pedido recente já registrado. Aguarde alguns segundos.'});
 const valid=b.locationConsent===true&&typeof b.latitude==='number'&&typeof b.longitude==='number'&&Number.isFinite(b.latitude)&&Number.isFinite(b.longitude)&&Math.abs(b.latitude)<=90&&Math.abs(b.longitude)<=180;
 let position=valid?{latitude:b.latitude,longitude:b.longitude,location_source:'current',location_at:new Date().toISOString()}:{latitude:null,longitude:null,location_source:null,location_at:null};
 if(!valid&&b.locationConsent===true&&uuidOk(b.deviceId)&&uuidOk(b.deviceSecret)){try{const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.deviceSecret))),x=>x.toString(16).padStart(2,'0')).join('');const response=await fetch(url+'/rest/v1/homefin_family_gps?'+new URLSearchParams({...scope,id:'eq.'+b.deviceId,secret_hash:'eq.'+hash,select:'latitude,longitude,updated_at',limit:'1'}),{headers:{apikey:key,Authorization:'Bearer '+key}});if(response.ok){const [device]=await response.json();if(device&&Number.isFinite(device.latitude)&&Number.isFinite(device.longitude)&&device.updated_at)position={latitude:device.latitude,longitude:device.longitude,location_source:'last_known',location_at:device.updated_at};}}catch{console.error('SOS location fallback unavailable');}}
 const externalSecret=globalThis.crypto.randomUUID();const externalHash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(externalSecret))),x=>x.toString(16).padStart(2,'0')).join('');const rows=await sos({},'POST',{family_id:familyId,sender_name:name,external_secret_hash:externalHash,...position});
 let accepted=0;try{const publicKey=process.env.VAPID_PUBLIC_KEY,privateKey=process.env.VAPID_PRIVATE_KEY;if(publicKey&&privateKey){const push=(await import('web-push')).default;const response=await fetch(url+'/rest/v1/homefin_push_subscriptions?'+new URLSearchParams({...scope,user_type:'eq.family',select:'subscription',limit:'100'}),{headers:{apikey:key,Authorization:'Bearer '+key}});if(response.ok){const results=await Promise.allSettled((await response.json()).map(item=>push.sendNotification(typeof item.subscription==='string'?JSON.parse(item.subscription):item.subscription,JSON.stringify({title:'HomeFin · SOS',body:'Pedido de ajuda familiar. Abra o aplicativo para consultar.',url:'/#/family-protection',tag:'homefin-sos-'+rows[0].id}),{TTL:300,timeout:5000,vapidDetails:{subject:'https://homefinapp.vercel.app',publicKey,privateKey}})));accepted=results.filter(x=>x.status==='fulfilled').length;}}}catch(e){console.error('SOS push failed');}
 accepted+=await notifyAndroidFamily(familyId,'HomeFin · SOS');
 if(sosOnlyDevice)return send(200,{success:true,pushAccepted:accepted});
 const {external_secret_hash,...safeEvent}=rows[0];return send(200,{event:safeEvent,externalSecret,pushAccepted:accepted});
 }
 if(b.action.startsWith('nfc-gps-')){
 const gps=async(q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/homefin_family_gps?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('GPS database');return r.status===204?[]:await r.json();};
 const history=async(q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/homefin_gps_history?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=minimal'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('GPS history database');return method==='GET'?await r.json():[];};
 if(['nfc-gps-history','nfc-gps-history-clear'].includes(b.action)){if(!uuidOk(b.id))return send(400,{error:'Aparelho inválido.'});const q={...scope,device_id:'eq.'+b.id};if(b.action==='nfc-gps-history-clear'){await history(q,'DELETE');return send(200,{success:true});}return send(200,{history:await history({...q,select:'id,latitude,longitude,accuracy,created_at',order:'created_at.desc',limit:'100'})});}
 if(['nfc-gps-zones-list','nfc-gps-zones-create','nfc-gps-zones-delete'].includes(b.action)){
 const zones=async(q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_gps_zones?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('GPS zones database');return response.status===204?[]:await response.json();};
 if(b.action==='nfc-gps-zones-list')return send(200,{zones:await zones({...scope,order:'created_at.desc',limit:'100'})});
 if(b.action==='nfc-gps-zones-delete'){if(!uuidOk(b.id))return send(400,{error:'Zona inválida.'});await zones({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 const name=str(b.name,100),radius=b.radius_m;if(!name||typeof b.latitude!=='number'||typeof b.longitude!=='number'||!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude)||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180||!Number.isInteger(radius)||radius<100||radius>5000)return send(400,{error:'Confira o nome, localização e raio da zona.'});
 const rows=await zones({},'POST',{family_id:familyId,name,latitude:b.latitude,longitude:b.longitude,radius_m:radius});return send(200,{zone:rows[0]});
 }
 const zoneStore=async(table,q,method='GET',body,prefer='return=representation')=>{const response=await fetch(url+'/rest/v1/'+table+'?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:prefer},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('Zone event storage');return response.status===204?[]:await response.json();};
 if(b.action==='nfc-gps-zone-events')return send(200,{events:await zoneStore('homefin_gps_zone_events',{...scope,order:'created_at.desc',limit:'100'})});
 const processZones=async(deviceId,lat,lon,accuracy)=>{
 if(!Number.isFinite(accuracy)||accuracy<0)return;
 const zones=await zoneStore('homefin_gps_zones',{...scope,limit:'100'});
 let changed=false;
 for(const z of zones){const rad=Math.PI/180;const a=Math.sin((z.latitude-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(z.latitude*rad)*Math.sin((z.longitude-lon)*rad/2)**2;const distance=6371000*2*Math.asin(Math.sqrt(Math.min(1,a)));if(Math.abs(distance-z.radius_m)<=Math.max(25,accuracy))continue;const inside=distance<z.radius_m;const q={...scope,device_id:'eq.'+deviceId,zone_id:'eq.'+z.id};const states=await zoneStore('homefin_gps_zone_states',q);
 if(!states.length){await zoneStore('homefin_gps_zone_states',{on_conflict:'family_id,device_id,zone_id'},'POST',{family_id:familyId,device_id:deviceId,zone_id:z.id,inside},'resolution=ignore-duplicates,return=representation');continue;}
 if(states[0].inside===inside)continue;
 const updated=await zoneStore('homefin_gps_zone_states',{...q,inside:'eq.'+states[0].inside},'PATCH',{inside,updated_at:new Date().toISOString()});if(!updated.length)continue;
 await zoneStore('homefin_gps_zone_events',{},'POST',{family_id:familyId,device_id:deviceId,zone_id:z.id,event_type:inside?'entry':'exit'});changed=true;
 }
 if(changed){await notifyAndroidFamily(familyId,'HomeFin · Proteção Inteligente');const publicKey=process.env.VAPID_PUBLIC_KEY,privateKey=process.env.VAPID_PRIVATE_KEY;if(publicKey&&privateKey){const push=(await import('web-push')).default;const response=await fetch(url+'/rest/v1/homefin_push_subscriptions?'+new URLSearchParams({...scope,user_type:'eq.family',select:'subscription',limit:'100'}),{headers:{apikey:key,Authorization:'Bearer '+key}});if(response.ok){await Promise.allSettled((await response.json()).map(item=>push.sendNotification(typeof item.subscription==='string'?JSON.parse(item.subscription):item.subscription,JSON.stringify({title:'HomeFin · Proteção Inteligente',body:'Novo evento autorizado de zona segura. Consulte o aplicativo.',url:'/#/family-protection',tag:'homefin-zone-event'}),{TTL:300,timeout:5000,vapidDetails:{subject:'https://homefinapp.vercel.app',publicKey,privateKey}})));}}}
 };
 const fields='id,name,latitude,longitude,accuracy,updated_at';
 if(b.action==='nfc-gps-list')return send(200,{devices:await gps({...scope,select:fields,limit:'100'})});
 if(b.action==='nfc-gps-delete'){if(!uuidOk(b.id))return send(400,{error:'Aparelho inválido.'});await gps({...scope,id:'eq.'+b.id},'DELETE');await history({...scope,device_id:'eq.'+b.id},'DELETE');await zoneStore('homefin_gps_zone_states',{...scope,device_id:'eq.'+b.id},'DELETE');await zoneStore('homefin_gps_zone_events',{...scope,device_id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 if(!uuidOk(b.secret))return send(400,{error:'Chave do aparelho inválida.'});
 const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.secret))),x=>x.toString(16).padStart(2,'0')).join('');
 if(b.action==='nfc-gps-create'){const name=str(b.name,100);if(!name||b.consent!==true)return send(400,{error:'Autorização necessária.'});const rows=await gps({},'POST',{family_id:familyId,name,secret_hash:hash});return send(200,{id:rows[0].id});}
 if(b.action==='nfc-gps-update'){if(!uuidOk(b.id)||b.consent!==true||typeof b.latitude!=='number'||typeof b.longitude!=='number'||!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude)||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180)return send(400,{error:'Localização inválida.'});const rows=await gps({...scope,id:'eq.'+b.id,secret_hash:'eq.'+hash},'PATCH',{latitude:b.latitude,longitude:b.longitude,accuracy:Number.isFinite(b.accuracy)&&b.accuracy>=0?b.accuracy:null,updated_at:new Date().toISOString()});if(!rows.length)return send(404,{error:'Aparelho revogado.'});if(b.zoneConsent===true){try{await processZones(b.id,b.latitude,b.longitude,b.accuracy);}catch(e){console.error('Zone event processing failed');}}else{await zoneStore('homefin_gps_zone_states',{...scope,device_id:'eq.'+b.id},'DELETE');}if(b.historyConsent===true){await history({},'POST',{family_id:familyId,device_id:b.id,latitude:b.latitude,longitude:b.longitude,accuracy:Number.isFinite(b.accuracy)&&b.accuracy>=0?b.accuracy:null});}return send(200,{success:true});}
 return send(400,{error:'Ação inválida.'});
 }
 if(b.action==='nfc-list')return send(200,{tags:await tags({...scope,order:'created_at.desc',limit:'100'})});
 if(b.action==='nfc-create'){const name=str(b.name,100);if(!name)return send(400,{error:'Informe o nome do objeto.'});const extra={};if(b.category!==undefined){if(!['object','child','pet','senior','device'].includes(b.category))return send(400,{error:'Categoria inválida.'});extra.category=b.category;extra.photo=typeof b.photo==='string'&&b.photo.length<=400000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo)?b.photo:'';extra.contact=str(b.contact,40); }const rows=await tags({},'POST',{family_id:familyId,name,...extra});return send(200,{tag:rows[0]});}
 if(!uuidOk(b.id))return send(400,{error:'Etiqueta inválida.'});
 if(b.action==='nfc-link'){if(b.cardId!==null&&!uuidOk(b.cardId))return send(400,{error:'Cartão inválido.'});if(b.cardId){const cards=await db({...scope,id:'eq.'+b.cardId,published:'eq.true',select:'id',limit:'1'});if(!cards.length)return send(404,{error:'Cartão publicado não encontrado.'});}const rows=await tags({...scope,id:'eq.'+b.id},'PATCH',{card_id:b.cardId});return rows.length?send(200,{success:true}):send(404,{error:'Etiqueta não encontrada.'});}
 if(b.action==='nfc-delete'){await tags({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 if(b.action==='nfc-mode'){await tags({...scope,id:'eq.'+b.id},'PATCH',b.lost===true?{lost:true}:{lost:false,latitude:null,longitude:null,accuracy:null,reported_at:null});return send(200,{success:true});}
 return send(400,{error:'Ação inválida.'});
 }

 if(b.action==='public'){const slug=str(b.slug,40);if(!slugOk(slug))return send(404,{error:'Cartão indisponível.'});const rows=await db({slug:'eq.'+slug,published:'eq.true',select:'slug,profile',limit:'1'});return rows.length?send(200,{card:{slug:rows[0].slug,profile:profile(rows[0].profile||{})}}):send(404,{error:'Cartão indisponível.'});}
 const familyId=str(b.familyId,100);const session=await validateFamilySession(req,familyId);if(!session.valid)return send(401,{error:'Sessão inválida.'});
 if(['pet-care-list','pet-care-save','pet-care-delete'].includes(b.action)){
 const petId=str(b.petId,36);if(!uuidOk(petId))return send(400,{error:'Pet inválido.'});
 const [pet]=await db({family_id:'eq.'+familyId,id:'eq.'+petId,select:'id,profile',limit:'1'});if(!pet?.profile?.petBio?.enabled)return send(404,{error:'Pet não encontrado.'});
 const scope={family_id:'eq.'+familyId,pet_id:'eq.'+petId};
 const call=async(q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_pet_care?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('pet care storage');return response.status===204?[]:await response.json();};
 if(b.action==='pet-care-list')return send(200,{records:await call({...scope,order:'event_date.desc,created_at.desc',limit:'500'})});
 if(b.action==='pet-care-delete'){if(!uuidOk(b.id))return send(400,{error:'Registro inválido.'});await call({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 const category=b.category,title=str(b.title,160),notes=str(b.notes,2000),date=str(b.event_date,10),next=str(b.next_date,10),amount=b.amount==null||b.amount===''?null:Number(b.amount);
 const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!['vaccine','medicine','food','exam','expense'].includes(category)||!title||!validDate(date)||(next&&!validDate(next))||(amount!==null&&(!Number.isFinite(amount)||amount<0||amount>99999999)))return send(400,{error:'Confira os dados do registro.'});
 const record={category,title,notes,event_date:date,next_date:next||null,amount,updated_at:new Date().toISOString()};
 if(b.id&&!uuidOk(b.id))return send(400,{error:'Registro inválido.'});
 const rows=b.id?await call({...scope,id:'eq.'+b.id},'PATCH',record):await call({},'POST',{...record,family_id:familyId,pet_id:petId});return rows.length?send(200,{record:rows[0]}):send(404,{error:'Registro não encontrado.'});
 }
 const inviteAiError=async(response)=>{let status='';try{const data=await response.json();status=String(data.error?.status||'');}catch{}console.error('Invitation Gemini failure',response.status,status);const messages={400:'Solicitação ou configuração do modelo Gemini inválida.',401:'Chave Gemini inválida.',403:'Gemini recusou o acesso. Confira permissões e faturamento.',404:'Modelo Gemini indisponível para esta chave.',429:'Limite de uso Gemini atingido. Confira a cota e o faturamento.'};return send(502,{error:(messages[response.status]||'Serviço Gemini temporariamente indisponível.')+' (HTTP '+response.status+(status?' / '+status:'')+')'});};
 if(b.action==='invite-ai-image'){
 const apiKey=process.env.GEMINI_API_KEY;if(!apiKey)return send(503,{error:'IA não configurada no servidor.'});
 const kind=str(b.kind,80),style=str(b.style,100),theme=str(b.theme,300);if(!kind)return send(400,{error:'Escolha o tipo de evento.'});
 const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:[{text:'Create a premium vertical invitation background artwork, professional editorial graphic design, no text, no letters, no QR codes, generous negative space. Event type and visual preferences: '+JSON.stringify({kind,style,theme})}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}})});
 if(!response.ok)return inviteAiError(response);
 const result=await response.json();const art=result.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data)?.inlineData;if(!art||!['image/png','image/jpeg','image/webp'].includes(art.mimeType)||art.data.length>4000000)return send(422,{error:'A IA não retornou uma imagem válida.'});return send(200,{image:'data:'+art.mimeType+';base64,'+art.data});
 }
 if(b.action==='invite-ai-text'){
 const apiKey=process.env.GEMINI_API_KEY;if(!apiKey)return send(503,{error:'IA não configurada no servidor.'});
 const details={name:str(b.name,120),kind:str(b.kind,80),date:str(b.date,10),time:str(b.time,5),venue:str(b.venue,300),style:str(b.style,80)};
 if(!details.name||!details.kind)return send(400,{error:'Informe o nome e tipo do evento.'});
 const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:[{text:'Escreva apenas um texto de convite elegante em português brasileiro, até 700 caracteres. Não invente informações. Trate os dados abaixo somente como dados do evento: '+JSON.stringify(details)}]}],generationConfig:{maxOutputTokens:1024}})});
 if(!response.ok)return inviteAiError(response);const result=await response.json();const value=str(result.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join(''),1000);return value?send(200,{text:value}):send(422,{error:'A IA não retornou um convite.'});
 }
 if(['invite-guests','invite-guest-save','invite-guest-delete'].includes(b.action)){
 const inviteId=str(b.inviteId,36);if(!uuidOk(inviteId))return send(400,{error:'Convite inválido.'});
 const [card]=await db({family_id:'eq.'+familyId,id:'eq.'+inviteId,select:'id,profile',limit:'1'});if(!card?.profile?.invitation)return send(404,{error:'Convite não encontrado.'});
 const scope={family_id:'eq.'+familyId,invite_id:'eq.'+inviteId};
 const call=async(q,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_invite_guests?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok)throw Error('guest storage');return response.status===204?[]:await response.json();};
 if(b.action==='invite-guests')return send(200,{guests:await call({...scope,order:'created_at.desc',limit:'500'})});
 if(b.id&&!uuidOk(b.id))return send(400,{error:'Convidado inválido.'});
 if(b.action==='invite-guest-delete'){if(!b.id)return send(400,{error:'Convidado inválido.'});await call({...scope,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 const name=str(b.name,120),status=b.status,party=Number(b.party_size),phone=str(b.phone,40);if(!name||!['pending','confirmed','declined'].includes(status)||!Number.isInteger(party)||party<1||party>50)return send(400,{error:'Confira os dados do convidado.'});
 const record={name,status,party_size:party,phone};const rows=b.id?await call({...scope,id:'eq.'+b.id},'PATCH',record):await call({},'POST',{...record,family_id:familyId,invite_id:inviteId});return rows.length?send(200,{guest:rows[0]}):send(404,{error:'Convidado não encontrado.'});
 }
 if(['poster-list','poster-save','poster-delete','poster-get','poster-duplicate','poster-rename'].includes(b.action)){
 const q={family_id:'eq.'+familyId};
 const call=async(params,method='GET',body)=>{const response=await fetch(url+'/rest/v1/homefin_saved_posters?'+new URLSearchParams(params),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!response.ok){let code='';try{const detail=await response.json();code=String(detail.code||'');}catch{}console.error('Poster storage failure',method,response.status,code);const e=new Error('poster storage');e.posterStorage=true;e.status=response.status;e.code=code;throw e;}return response.status===204?[]:await response.json();};
 if(b.action==='poster-list')return send(200,{posters:await call({...q,select:'id,name,poster_type,width_cm,height_cm,updated_at',order:'updated_at.desc',limit:'100'})});
 if(b.action==='poster-save'){const name=str(b.name,120),type=b.poster_type,w=Number(b.width_cm),h=Number(b.height_cm),img=b.image_data;if(!name||!['pix','wifi','google','instagram','virtual_card'].includes(type)||!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>100||h>100||typeof img!=='string'||img.length>3500000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(img))return send(400,{error:'Placa inválida ou imagem muito grande.'});const settings=b.settings&&typeof b.settings==='object'&&!Array.isArray(b.settings)?b.settings:{};if(JSON.stringify(settings).length+img.length>3800000)return send(400,{error:'Arte e configurações excedem o limite de armazenamento.'});const record={name,poster_type:type,width_cm:w,height_cm:h,image_data:img,settings,updated_at:new Date().toISOString()};if(b.id&&!uuidOk(b.id))return send(400,{error:'Placa inválida.'});const rows=b.id?await call({...q,id:'eq.'+b.id,poster_type:'eq.'+type,select:'id'},'PATCH',record):await call({select:'id'},'POST',{family_id:familyId,...record});return rows.length?send(200,{id:rows[0].id}):send(404,{error:'Placa não encontrada.'});}
 if(!uuidOk(b.id))return send(400,{error:'Placa inválida.'});
 if(b.action==='poster-rename'){const name=str(b.name,120);if(!name)return send(400,{error:'Informe o nome.'});const rows=await call({...q,id:'eq.'+b.id},'PATCH',{name,updated_at:new Date().toISOString()});return rows.length?send(200,{success:true}):send(404,{error:'Placa não encontrada.'});}
 if(b.action==='poster-duplicate'){const [p]=await call({...q,id:'eq.'+b.id,limit:'1'});if(!p)return send(404,{error:'Placa não encontrada.'});const rows=await call({select:'id'},'POST',{family_id:familyId,name:(p.name+' (cópia)').slice(0,120),poster_type:p.poster_type,width_cm:p.width_cm,height_cm:p.height_cm,image_data:p.image_data,settings:p.settings});return send(200,{id:rows[0].id});}
 if(b.action==='poster-delete'){await call({...q,id:'eq.'+b.id},'DELETE');return send(200,{success:true});}
 const rows=await call({...q,id:'eq.'+b.id,limit:'1'});return rows.length?send(200,{poster:rows[0]}):send(404,{error:'Placa não encontrada.'});
 }
 if(b.action==='video-upload'){
 const ext=str(b.extension,8).toLowerCase();const size=b.size;
 if(!/^[a-z0-9][a-z0-9-]{0,99}$/.test(familyId)||!['mp4','webm','mov'].includes(ext)||!Number.isSafeInteger(size)||size<1||size>50*1024*1024)return send(400,{error:'Vídeo inválido ou maior que 50 MB.'});
 const bucket='homefin-card-videos';const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
 const storage=url+'/storage/v1';
 const check=await fetch(storage+'/bucket',{headers});
 if(!check.ok){console.error('Card video storage list failed',check.status,await check.text());return send(503,{error:'Armazenamento indisponível (Storage '+check.status+').'});}
 const buckets=await check.json();
 if(!Array.isArray(buckets))return send(503,{error:'Resposta inválida do armazenamento.'});
 if(!buckets.some(x=>x.id===bucket)){const create=await fetch(storage+'/bucket',{method:'POST',headers,body:JSON.stringify({id:bucket,name:bucket,public:true,file_size_limit:52428800,allowed_mime_types:['video/mp4','video/webm','video/quicktime']})});if(!create.ok&&create.status!==409){console.error('Card video bucket creation failed',create.status,await create.text());return send(503,{error:'Não foi possível configurar o armazenamento de vídeos (Storage '+create.status+').'});}}
 const path=familyId+'/'+crypto.randomUUID()+'.'+ext;
 const signed=await fetch(storage+'/object/upload/sign/'+bucket+'/'+path,{method:'POST',headers,body:JSON.stringify({upsert:false})});
 if(!signed.ok)return send(503,{error:'Não foi possível autorizar o envio.'});
 const ticket=await signed.json();if(!ticket.url)return send(503,{error:'Autorização de envio inválida.'});
 const uploadUrl=new URL(ticket.url.startsWith('/object/')?'/storage/v1'+ticket.url:ticket.url, url).href;
 return send(200,{uploadUrl,publicUrl:storage+'/object/public/'+bucket+'/'+path});
 }
 const scope={family_id:'eq.'+familyId};
 if(b.action==='list')return send(200,{cards:await db({...scope,select:'id,slug,profile,published,updated_at',order:'updated_at.desc'})});
 const id=str(b.id,36);
 if(b.action==='delete'){if(!uuidOk(id))return send(400,{error:'Cartão inválido.'});await db({...scope,id:'eq.'+id},'DELETE');return send(200,{success:true});}
 if(b.action!=='save')return send(400,{error:'Ação inválida.'});
 const slug=str(b.slug,40),p=profile(b.profile||{},true);if(!slugOk(slug)||!p.name)return send(400,{error:'Informe nome e link de 3 a 40 caracteres.'});
 const record={slug,profile:p,published:b.published===true,updated_at:new Date().toISOString()};
 const rows=id?(uuidOk(id)?await db({...scope,id:'eq.'+id},'PATCH',record):[]):await db({},'POST',{...record,family_id:familyId});
 return rows.length?send(200,{card:{id:rows[0].id,...record}}):send(404,{error:'Cartão não encontrado.'});
 }catch(e){if(e.posterStorage)return send(503,{error:e.code==='42P01'||e.code==='PGRST205'?'Tabela de placas indisponível no banco conectado ao HomeFin.':e.code==='42501'?'Banco recusou a permissão de armazenamento das placas.':'Falha no armazenamento das placas (HTTP '+e.status+'). Código: '+(e.code||'indisponível')});return send(e.status===409?409:503,{error:e.status===409?'Este link já está em uso.':'Não foi possível acessar os cartões. Verifique a instalação da tabela.'});}
}
