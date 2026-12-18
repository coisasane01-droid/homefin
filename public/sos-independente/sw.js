// HomeFin SOS - isolated, test-only notifications. No offline cache of private data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 // This worker only displays the fixed test message, never arbitrary alerts.
 event.waitUntil(self.registration.showNotification('HomeFin SOS — TESTE',{
  body:data.kind==='homefin-sos-test'?'Este é um aviso de teste do seu aparelho. Nenhuma emergência foi acionada.':'Aviso de teste. Abra o aplicativo para consultar.',
  icon:'/sos-independente/sos-icon-192.png',badge:'/sos-independente/sos-icon-192.png',
  tag:'homefin-sos-test',data:{url:'/sos-independente/'}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL('/sos-independente/',self.location.origin);
  for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
   if(new URL(client.url).origin===target.origin&&new URL(client.url).pathname.startsWith('/sos-independente/'))return client.focus();
  }
  return self.clients.openWindow(target.href);
 })());
});
