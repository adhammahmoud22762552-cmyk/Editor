/* Offline-first service worker: after one online visit the app opens with no internet.
   Same-origin files are served from cache first and refreshed quietly when online. */
const C='player-v8';
const SHELL=['./','index.html','login-bg.mp4','manifest.json','icon-192.png','icon-512.png'];
const INDEX=new URL('index.html',self.registration.scope).href;
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>r.ok&&r.status===200?c.put(u==='./'?INDEX:new URL(u,self.registration.scope).href,r):0).catch(()=>{})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
function ranged(req,res){
  const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');if(!m)return res;
  return res.blob().then(b=>{
    const n=b.size;let s=m[1]?+m[1]:0,e=m[2]?+m[2]:n-1;
    if(!m[1]&&m[2]){s=Math.max(0,n-+m[2]);e=n-1}
    e=Math.min(e,n-1);
    return new Response(b.slice(s,e+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'video/mp4','Content-Range':'bytes '+s+'-'+e+'/'+n,'Content-Length':String(e-s+1),'Accept-Ranges':'bytes'}});
  });
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.endsWith('/sw.js'))return;
  const nav=r.mode==='navigate',key=nav?INDEX:u.origin+u.pathname;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    const hit=await c.match(key);
    const upd=fetch(nav?INDEX:u.href,{cache:'no-cache'}).then(res=>{if(res&&res.status===200)c.put(key,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(upd);return r.headers.get('range')?ranged(r,hit):hit}
    const res=await upd;
    if(res)return r.headers.get('range')?ranged(r,res):res;
    return new Response('offline',{status:503,headers:{'Content-Type':'text/plain'}});
  })());
});
