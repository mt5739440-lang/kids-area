const fs=require("fs"),vm=require("vm");
const src=fs.readFileSync(__dirname+"/../src/sw.js","utf8");let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
function mk(fetchImpl,pre){
 const reloads=[],strKeys=[],store=new Map(Object.entries(pre||{})),L={},puts=[];
 const cache={add:async f=>{const nm=typeof f==="string"?f:f.url.replace("http://x/","");reloads.push(typeof f!=="string"&&f.cache);const r=await fetchImpl(new Request("http://x/"+nm));if(!r||!r.ok)throw 1;store.set("/"+nm,r)},
  match:async(r)=>{const u=new URL(typeof r==="string"?"http://x/"+r:r.url);return store.get(u.pathname)},
  put:async(r,res)=>{if(res.status===206)throw 1;const k=typeof r==="string"?r:r.url;strKeys.push(typeof r==="string");puts.push(new URL(k).pathname+new URL(k).search);store.set(new URL(k).pathname,res)}};
 const ctx={self:{location:{origin:"http://x"},addEventListener:(n,f)=>L[n]=f,skipWaiting(){},clients:{claim(){}}},caches:{open:async()=>cache,keys:async()=>[],delete:async()=>1},fetch:fetchImpl,Request:class extends Request{constructor(f,o){super(typeof f==="string"&&!/^http/.test(f)?new URL(f,"http://x/sw.js").href:f,o)}},Response,URL,Promise};
 vm.runInNewContext(src,ctx);return {L,store,puts,reloads,strKeys};
}
(async()=>{
 // install tolerates a missing file
 const m=mk(async r=>r.url.includes("icon-512")?new Response("",{status:404}):new Response("ok"));
 await new Promise(res=>m.L.install({waitUntil:p=>p.then(res)}));ok(m.store.size===20,"install caches the rest when one file 404s ("+m.store.size+")");
 ok(m.reloads.every(x=>x==="reload"),"install requests use cache:reload");
 // CORE failure aborts install (old cache stays), OPT failure does not
 let failed=false;const mc=mk(async r=>r.url.endsWith("/js/02-core.js")?new Response("",{status:500}):new Response("ok"));
 try{await new Promise((res,rej)=>mc.L.install({waitUntil:p=>p.then(res,rej)}))}catch(e){failed=true}ok(failed,"install fails when a CORE file fails");
 // cached hit: served at once, refresh awaited via waitUntil, stored without query
 const m2=mk(async()=>new Response("new"),{"/js/02-core.js":new Response("old")});let wu=null,rsp;
 m2.L.fetch({request:new Request("http://x/js/02-core.js?v=3"),respondWith:p=>rsp=p,waitUntil:p=>wu=p});
 const out=await rsp;ok(await out.text()==="old","cache hit returned first");ok(!!wu,"waitUntil bound to refresh");await wu;
 ok(m2.puts.join()==="/js/02-core.js"&&m2.strKeys[0]===true,"stored without query string, key is a plain string: "+m2.puts);
 // 206 not cached, no error
 const m3=mk(async()=>new Response("p",{status:206}));let r3;m3.L.fetch({request:new Request("http://x/a.js"),respondWith:p=>r3=p,waitUntil(){}});
 ok((await r3).status===206&&m3.puts.length===0,"206 passes through, not cached");
 // offline navigate without index.html => error response, no TypeError
 const m4=mk(async()=>{throw 1});let r4;m4.L.fetch({request:new Request("http://x/",{}),respondWith:p=>r4=p,waitUntil(){}});
 let ok4=false;try{const x=await r4;ok4=x&&x.type==="error"}catch(e){ok4=false}ok(ok4,"no cache + offline gives Response.error, not undefined");
 // ردّ متحوَّل (redirected) لا يُخزَّن في الكاش
 {const rd=new Response("moved",{status:200});Object.defineProperty(rd,"redirected",{value:true});
  const m6=mk(async()=>rd);let r6;m6.L.fetch({request:new Request("http://x/redir.js"),respondWith:p=>r6=p,waitUntil(){}});
  const got=await r6;await new Promise(r=>setTimeout(r,20));
  ok(got.status===200&&m6.puts.length===0&&!m6.store.has("/redir.js"),"redirected response passes through but is not cached");}
 // only-if-cached ignored
 const m5=mk(async()=>new Response("x"));let called=false;m5.L.fetch({request:{method:"GET",cache:"only-if-cached",mode:"cors",url:"http://x/a"},respondWith:()=>called=true});
 ok(!called,"only-if-cached non-same-origin skipped");
 process.exit(bad?1:0);
})();
