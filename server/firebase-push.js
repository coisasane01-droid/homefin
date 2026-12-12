import { createSign } from 'node:crypto';
let cached;
export async function firebaseAccess(){
 const config=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}');
 if(!config.project_id||!config.client_email||!config.private_key)throw Error('Firebase não configurado');
 if(cached?.project===config.project_id&&cached.expires>Date.now()+60000)return cached;
 const now=Math.floor(Date.now()/1000);
 const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const jwt=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:config.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const signature=createSign('RSA-SHA256').update(jwt).sign(config.private_key,'base64url');
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+signature}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Falha na autenticação Firebase');
 const data=await response.json();
 if(!data.access_token)throw Error('Token Firebase indisponível');
 return cached={project:config.project_id,token:data.access_token,expires:Date.now()+Number(data.expires_in||3600)*1000};
}
export async function sendFirebasePush(token,title,body,url='/'){
 const auth=await firebaseAccess();
 const response=await fetch('https://fcm.googleapis.com/v1/projects/'+encodeURIComponent(auth.project)+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({message:{token,notification:{title:String(title),body:String(body)},data:{url:String(url)},android:{priority:'HIGH',ttl:title==='HomeFin · SOS'?'300s':'3600s',notification:{sound:'default',...(title==='HomeFin · SOS'?{channel_id:'homefin_sos',notification_priority:'PRIORITY_HIGH'}:{})}}}}),signal:AbortSignal.timeout(10000)});
 if(!response.ok){const data=await response.json().catch(()=>({}));return {success:false,unregistered:data.error?.details?.some(d=>d.errorCode==='UNREGISTERED')===true};}
 return {success:true};
}

export async function nativeSubscriptions(familyId){
 const base=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').replace(/\/$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const headers={apikey:key,Authorization:'Bearer '+key};
 const q=new URLSearchParams({family_id:'eq.'+familyId,select:'token'});
 const response=await fetch(base+'/rest/v1/homefin_native_push_tokens?'+q,{headers});
 if(!response.ok)throw Error('Consulta de dispositivos Android indisponível');
 return (await response.json()).map(row=>({nativeToken:row.token,familyId}));
}
export async function deliverNative(row,payload){
 const p=JSON.parse(payload);
 const urgent=p.title==='HomeFin · SOS';
 const result=await sendFirebasePush(row.nativeToken,urgent?'HomeFin · SOS':'HomeFin',urgent?'Pedido de ajuda familiar. Abra o aplicativo.':'Você tem uma nova notificação. Consulte o aplicativo.',urgent?'/#/family-protection':'/');
 if(result.unregistered){
 const base=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').replace(/\/$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 await fetch(base+'/rest/v1/homefin_native_push_tokens?'+new URLSearchParams({token:'eq.'+row.nativeToken,family_id:'eq.'+row.familyId}),{method:'DELETE',headers:{apikey:key,Authorization:'Bearer '+key}});
 }
 if(!result.success)throw Error('Envio Firebase não aceito');
}
