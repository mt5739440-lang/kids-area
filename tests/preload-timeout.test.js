// preload.js: لو انتهت مهلة الـ4 ثوانٍ وبدأ التطبيق على localStorage، لا يجوز لردود IndexedDB المتأخرة أن تلمس التخزين. node tests/preload-timeout.test.js
const {JSDOM}=require("jsdom"),fs=require("fs"),path=require("path");let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const code=fs.readFileSync(path.join(__dirname,"..","src/preload.js"),"utf8");
function run(late){
 const dom=new JSDOM('<body></body>',{runScripts:"outside-only",url:"http://localhost/?idb=1"}),w=dom.window;
 let timer=null,rq=null,closed=0;const store={ls_db2:"{}"};
 w.localStorage.setItem("ls_db2",'{"keep":1}');
 const real=w.setTimeout.bind(w);w.setTimeout=(f,ms)=>{if(ms===4000){timer=f;return 1}return real(f,ms)};w.clearTimeout=()=>{};
 const req=()=>({});
 const db={close(){closed++},transaction(){const tx={objectStore:()=>({get:k=>{const r=req();real(()=>{r.result=store[k];r.onsuccess&&r.onsuccess()},0);return r},put:(v,k)=>{store[k]=v}})};real(()=>tx.oncomplete&&tx.oncomplete(),0);return tx}};
 w.indexedDB={open(){rq=req();rq.result=db;return rq}};
 w.eval(code);
 const scripts=()=>w.document.querySelectorAll("script").length;
 return {w,timer:()=>timer,rq:()=>rq,scripts,closed:()=>closed};
}
(async()=>{
 const a=run();
 a.timer()();                                       // انتهت المهلة: التطبيق يبدأ على localStorage
 ok(a.scripts()===14&&a.w.__KA_PRE===null,"timeout boots app on localStorage (14 scripts, no preload)");
 a.rq().onsuccess();                                // ثم يصل ردّ IndexedDB متأخرًا
 await new Promise(r=>setTimeout(r,50));
 ok(a.w.localStorage.getItem("ls_db2")==='{"keep":1}',"late IndexedDB does not delete localStorage data");
 ok(a.w.__KA_DB===undefined,"late IndexedDB does not set __KA_DB after app started");
 ok(a.scripts()===14,"scripts not injected twice");
 ok(a.closed()===1,"late connection closed");
 // الحالة الطبيعية: IndexedDB يرد قبل المهلة
 const b=run();b.rq().onsuccess();await new Promise(r=>setTimeout(r,80));
 ok(b.scripts()===14&&b.w.__KA_DB&&b.w.__KA_PRE&&b.w.__KA_PRE.ok===true,"normal path still boots with IndexedDB");
 ok(b.w.localStorage.getItem("ls_db2")===null,"normal path migrates localStorage -> IndexedDB");
 process.exit(bad?1:0);
})();
