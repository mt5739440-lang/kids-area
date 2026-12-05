/* SYSTEM KIDS AREA — app-shell cache so the app opens even without internet.
   Only same-origin files are cached; Supabase requests (other origin) are never touched. */
const VER="ka-v61";
const SHELL=["./","index.html","styles.css","app.js","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VER).then(c=>Promise.all(SHELL.map(f=>c.add(f).catch(()=>0)))).then(()=>self.skipWaiting()))});  // one missing file no longer blocks the install
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;
 if(r.cache==="only-if-cached"&&r.mode!=="same-origin")return;
 const u=new URL(r.url);if(u.origin!==self.location.origin)return;
 const key=new Request(u.origin+u.pathname);                  // store without the query string, same as the lookup (ignoreSearch)
 e.respondWith(caches.open(VER).then(async c=>{
  const hit=await c.match(r,{ignoreSearch:true});
  const net=fetch(r).then(async res=>{if(res&&res.status===200)await c.put(key,res.clone()).catch(()=>0);return res}).catch(()=>null);
  if(hit){e.waitUntil(net);return hit}                         // cached copy now; the refresh keeps the worker alive until it finishes
  const res=await net;if(res)return res;
  return (r.mode==="navigate"&&await c.match("index.html"))||Response.error();
 }));
});
