import { validateFamilySession } from './_family-session.js';
const slugOk = s => /^[a-z0-9][a-z0-9-]{2,39}$/.test(s);
const uuidOk = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const webUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}};
const image=v=>typeof v==='string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length<=450000?v:'';
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
function profile(p={}){
 return {name:str(p.name,120),role:str(p.role,120),company:str(p.company,120),city:str(p.city,120),bio:str(p.bio,1000),phone:str(p.phone,40),whatsapp:str(p.whatsapp,40),email:str(p.email,160),address:str(p.address,240),photo:image(p.photo),logo:image(p.logo),cover:image(p.cover),accent:color(p.accent,'#38bdf8'),background:color(p.background,'#081426'),foreground:color(p.foreground,'#ffffff'),font:['modern','classic','rounded'].includes(p.font)?p.font:'modern',theme:['noite','claro','aurora','ouro'].includes(p.theme)?p.theme:'noite',motionEffect:['aurora','particles','neon','glass','cinematic','none'].includes(p.motionEffect)?p.motionEffect:'aurora',motionIntensity:['subtle','balanced','vivid'].includes(p.motionIntensity)?p.motionIntensity:'balanced',motionSpeed:['slow','normal','fast'].includes(p.motionSpeed)?p.motionSpeed:'normal',motionColor:color(p.motionColor,'#18d9ff'),links:Array.isArray(p.links)?p.links.slice(0,30).map(l=>({title:str(l?.title,100),description:str(l?.description,180),url:webUrl(l?.url)})).filter(l=>l.title&&l.url):[]};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const send=(status,data)=>res.status(status).json(data);
 try{
 const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').replace(/\/+$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return send(503,{error:'Serviço indisponível.'});
 const db=async(q,method='GET',body)=>{const r=await fetch(url+'/rest/v1/homefin_virtual_cards?'+new URLSearchParams(q),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const e=new Error('Falha no banco de cartões.');e.status=r.status;throw e;}return r.status===204?[]:await r.json();};
 const b=req.body||{};
 if(b.action==='public'){const slug=str(b.slug,40);if(!slugOk(slug))return send(404,{error:'Cartão indisponível.'});const rows=await db({slug:'eq.'+slug,published:'eq.true',select:'slug,profile',limit:'1'});return rows.length?send(200,{card:rows[0]}):send(404,{error:'Cartão indisponível.'});}
 const familyId=str(b.familyId,100);const session=await validateFamilySession(req,familyId);if(!session.valid)return send(401,{error:'Sessão inválida.'});
 const scope={family_id:'eq.'+familyId};
 if(b.action==='list')return send(200,{cards:await db({...scope,select:'id,slug,profile,published,updated_at',order:'updated_at.desc'})});
 const id=str(b.id,36);
 if(b.action==='delete'){if(!uuidOk(id))return send(400,{error:'Cartão inválido.'});await db({...scope,id:'eq.'+id},'DELETE');return send(200,{success:true});}
 if(b.action!=='save')return send(400,{error:'Ação inválida.'});
 const slug=str(b.slug,40),p=profile(b.profile||{});if(!slugOk(slug)||!p.name)return send(400,{error:'Informe nome e link de 3 a 40 caracteres.'});
 const record={slug,profile:p,published:b.published===true,updated_at:new Date().toISOString()};
 const rows=id?(uuidOk(id)?await db({...scope,id:'eq.'+id},'PATCH',record):[]):await db({},'POST',{...record,family_id:familyId});
 return rows.length?send(200,{card:{id:rows[0].id,...record}}):send(404,{error:'Cartão não encontrado.'});
 }catch(e){return send(e.status===409?409:503,{error:e.status===409?'Este link já está em uso.':'Não foi possível acessar os cartões. Verifique a instalação da tabela.'});}
}
