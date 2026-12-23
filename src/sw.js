/* SYSTEM KIDS AREA — app-shell cache so the app opens even without internet.
   Only same-origin files are cached; Supabase requests (other origin) are never touched. */
const VER="ka-v94";
const CORE=["./","index.html","styles.css","preload.js","js/01-i18n.js","js/02-core.js","js/03-visits.js","js/04-pos.js","js/05-parties.js","js/06-hr.js","js/07-ops.js","js/08-reports.js","js/09-branches.js","js/10-sync.js","js/11-launch-import.js","js/12-extras.js","js/13-loyalty-keyboard.js","js/14-security.js"];                       // required: if one fails, install fails and the old good cache stays active
const OPT=["manifest.webmanifest","icon-192.png","icon-512.png"];           // optional: a miss is ignored
const fresh=f=>new Request(f,{cache:"reload"});                             // bypass the HTTP cache so a stale copy is never installed
self.addEventListener("install",e=>{e.waitUntil(caches.open(VER).then(async c=>{
 await Promise.all(CORE.map(f=>c.add(fresh(f))));
 await Promise.all(OPT.map(f=>c.add(fresh(f)).catch(()=>0)));
}).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;
 if(r.cache==="only-if-cached"&&r.mode!=="same-origin")return;
 const u=new URL(r.url);if(u.origin!==self.location.origin)return;
 const key=u.origin+u.pathname;                                             // store without the query string, same as the lookup (ignoreSearch)
 e.respondWith(caches.open(VER).then(async c=>{
  const hit=await c.match(r,{ignoreSearch:true});
  const net=fetch(r).then(async res=>{if(res&&res.status===200&&!res.redirected)await c.put(key,res.clone()).catch(()=>0);return res}).catch(()=>null);
  if(hit){e.waitUntil(net);return hit}                         // cached copy now; the refresh keeps the worker alive until it finishes
  const res=await net;if(res)return res;
  return (r.mode==="navigate"&&await c.match("index.html"))||Response.error();
 }));
});

/* الضغط على إشعار انتهاء الوقت يفتح/يُظهر نافذة التطبيق */
self.addEventListener("notificationclick",e=>{e.notification.close();
 e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{const c=cs[0];return c&&c.focus?c.focus():self.clients.openWindow("./")}))});
