self.addEventListener('push',ev=>{
 const data=ev.data?.json()||{};
 const total=Number(data.count)||0;
 ev.waitUntil(self.registration.showNotification('HiriBegi · Vitoria-Gasteiz',{
  body:total+' novedades. '+(Number(data.offers)||0)+' avisos por debajo del máximo. Abre el radar para revisarlos.',
  tag:'hiribegi',icon:'/HiriBegi.svg',data:{path:'/radar'}
 }))
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/radar'))});
