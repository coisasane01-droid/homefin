import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { getFamilySessionToken } from './familyAuth';
import { homefinApiUrl } from './nativeApi';
export const isAndroidPush = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
export async function registerAndroidPush(familyId:string):Promise<void>{
 let permission=await PushNotifications.checkPermissions();
 if(permission.receive!=='granted')permission=await PushNotifications.requestPermissions();
 if(permission.receive!=='granted')throw Error('Autorize as notificações nas configurações do Android.');
 await PushNotifications.createChannel({id:'homefin_sos',name:'HomeFin SOS',description:'Pedidos de ajuda familiar',importance:5,visibility:0,vibration:true,sound:'default'});
 const session=await getFamilySessionToken(familyId);
 if(!session)throw Error('Sessão familiar inválida.');
 let resolveToken:(token:string)=>void=()=>{},rejectToken:(error:Error)=>void=()=>{};
 const pending=new Promise<string>((resolve,reject)=>{resolveToken=resolve;rejectToken=reject;});
 const registration=await PushNotifications.addListener('registration',event=>resolveToken(event.value));
 const failure=await PushNotifications.addListener('registrationError',()=>rejectToken(Error('Falha no registro Firebase.')));
 const timer=setTimeout(()=>rejectToken(Error('Tempo limite do registro Firebase.')),20000);
 try{
 await PushNotifications.register();
 const token=await pending;
 const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session},body:JSON.stringify({action:'native-push-register',familyId,token})});
 if(!response.ok)throw Error('Não foi possível cadastrar notificações no HomeFin.');
 localStorage.setItem('homefin_native_push_'+familyId,token);
 }finally{clearTimeout(timer);await registration.remove();await failure.remove();}
}

export async function removeAndroidPush(familyId:string):Promise<void>{
 const token=localStorage.getItem('homefin_native_push_'+familyId);
 if(token){
 const session=await getFamilySessionToken(familyId);
 if(!session)throw Error('Sessão familiar inválida.');
 const response=await fetch(homefinApiUrl('/api/family-data?mode=virtual-cards'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session},body:JSON.stringify({action:'native-push-remove',familyId,token})});
 if(!response.ok)throw Error('Não foi possível remover o cadastro de notificações.');
 }
 await PushNotifications.unregister();
 localStorage.removeItem('homefin_native_push_'+familyId);
}
