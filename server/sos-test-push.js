import webpush from 'web-push';
import { firebaseAccess } from './firebase-push.js';
import { isSupportedPushEndpoint } from '../api/_push-endpoint.js';

const TITLE='HomeFin SOS — TESTE';
const BODY='Este é um aviso de teste do seu aparelho. Nenhuma emergência foi acionada.';
const TARGET='/sos-independente/';
export function sosPushProviders(){
 let android=false;
 try{const c=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}');android=!!(c.project_id&&c.client_email&&c.private_key)}catch{}
 const key=process.env.VAPID_PUBLIC_KEY||'',web=!!(process.env.VAPID_PRIVATE_KEY&&/^[A-Za-z0-9_-]+$/.test(key)&&Buffer.from(key,'base64url').length===65);
 return {android,web,webPublicKey:web?key:null};
}
export function normalizeSosPush(kind,value){
 if(kind==='android'){
   const token=value?.token;
   return typeof token==='string'&&/^[A-Za-z0-9_:\-]{20,4096}$/.test(token)?{token}:null;
 }
 if(kind!=='web'||!value||!isSupportedPushEndpoint(value.endpoint))return null;
 try{
   const endpoint=new URL(value.endpoint);
   if(endpoint.username||endpoint.password||endpoint.port||endpoint.hash)return null;
   const a=value.keys?.auth,p=value.keys?.p256dh;
   if(typeof a!=='string'||typeof p!=='string'||!/^[A-Za-z0-9_-]{22,24}$/.test(a)||!/^[A-Za-z0-9_-]{87,88}$/.test(p))return null;
   const auth=Buffer.from(a,'base64url'),point=Buffer.from(p,'base64url');
   if(auth.length!==16||point.length!==65||point[0]!==4)return null;
   return {endpoint:endpoint.href,keys:{auth:a,p256dh:p}};
 }catch{return null}
}
export async function sendSosTestPush(kind,subscription){
 const data=normalizeSosPush(kind,subscription);
 if(!data)return {accepted:false,expired:true};
 const providers=sosPushProviders();
 if(!providers[kind])return {accepted:false,expired:false};
 if(kind==='web'){
   try{
     await webpush.sendNotification(data,JSON.stringify({kind:'homefin-sos-test',title:TITLE,body:BODY,url:TARGET}),{
       TTL:120,urgency:'normal',timeout:8000,
       vapidDetails:{subject:process.env.VAPID_SUBJECT||'https://homefinapp.vercel.app',publicKey:providers.webPublicKey,privateKey:process.env.VAPID_PRIVATE_KEY}
     });
     return {accepted:true,expired:false};
   }catch(e){return {accepted:false,expired:[404,410].includes(Number(e?.statusCode))}}
 }
 try{
   const auth=await firebaseAccess();
   const res=await fetch('https://fcm.googleapis.com/v1/projects/'+encodeURIComponent(auth.project)+'/messages:send',{
     method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},
     body:JSON.stringify({message:{token:data.token,notification:{title:TITLE,body:BODY},data:{kind:'homefin-sos-test',url:TARGET},android:{priority:'NORMAL',ttl:'120s',notification:{channel_id:'homefin_sos_test',sound:'default'}}}}),signal:AbortSignal.timeout(10000)
   });
   if(res.ok)return {accepted:true,expired:false};
   const body=await res.json().catch(()=>({}));return {accepted:false,expired:body.error?.details?.some(d=>d.errorCode==='UNREGISTERED')===true};
 }catch{return {accepted:false,expired:false}}
}
