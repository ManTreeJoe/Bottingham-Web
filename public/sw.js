const cacheName='bottingham-public-v3'
const files=['/','/demo/','/welcome.css','/realm.css','/realm.js','/breeze.js','/manifest.webmanifest','/crest.svg','/icon-180.png','/icon-192.png','/icon-512.png','/paper.svg','/0.ttf','/2.ttf','/6.ttf',...['shire','dusk','town','lane','mill','woods','apothecary'].map(n=>'/'+n+'.webp')]
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('bottingham-public-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname)||url.search)return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const response=await fetch(req,{cache:'no-cache'})
   if(response.ok)await cache.put(req,response.clone()).catch(()=>{})
   return response
  }catch{
   return await cache.match(req)||Response.error()
  }
 })())
})
