const prefix='climbglass-'+self.registration.scope, version=prefix+'VERSION', assets=FILES
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(a=>new Request(a,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k);await clients.claim()})())
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 const file=e.request.mode==='navigate'?'index.html':e.request.url.slice(self.registration.scope.length)
 if(assets.includes(file))e.respondWith(caches.open(version).then(async c=>await c.match(file)||fetch(e.request)))
}
