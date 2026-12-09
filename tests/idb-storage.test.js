// النقل إلى IndexedDB: preload.js (هجرة آمنة + رجوع تلقائي) وطبقة KV في src/js. node tests/idb-storage.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs"),path=require("path");
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// ---- IndexedDB وهمي بسيط في الذاكرة ----
function mkIdb(o){o=o||{};const store=new Map(o.init||[]);const log=[];
 const mkReq=(fn)=>{const r={};setTimeout(()=>{try{r.result=fn();r.onsuccess&&r.onsuccess({})}catch(e){r.error=e;r.onerror&&r.onerror({})}},0);return r};
 const db={store,log,transaction(n,mode){const t={};const ops=[];
  t.objectStore=()=>({get:k=>mkReq(()=>{const v=store.get(k);return o.corruptRead&&v!==undefined?v+"X":v}),put:(v,k)=>{if(o.failPut)throw new Error("quota");ops.push(()=>{store.set(k,v);log.push(["put",k])});},delete:k=>{ops.push(()=>{store.delete(k);log.push(["del",k])})}});
  setTimeout(()=>{ops.forEach(f=>f());t.oncomplete&&t.oncomplete()},0);return t}};
 return {open:()=>{const r={};setTimeout(()=>{if(o.failOpen){r.onerror&&r.onerror({});return}r.result=db;r.onupgradeneeded&&r.onupgradeneeded();r.onsuccess&&r.onsuccess({})},0);return r},db}}
async function runPreload(opts){
 const dom=new JSDOM('<body></body>',{runScripts:"outside-only",url:"http://localhost/"+(opts.query||"")});const w=dom.window;
 if(opts.ls)Object.keys(opts.ls).forEach(k=>w.localStorage.setItem(k,opts.ls[k]));if(opts.flag!==false)w.localStorage.setItem("ls_idb","1");
 let idb=null;if(opts.idb!==false){idb=mkIdb(opts.idbOpt);w.indexedDB=idb}
 w.eval(fs.readFileSync(path.join(__dirname,"..","src","preload.js"),"utf8"));
 await wait(60);return {w,idb,script:w.document.querySelector('script[src="js/01-i18n.js"]')};
}
(async()=>{
 // 1) هجرة أولى: localStorage -> IndexedDB، ثم حذف النسخة القديمة بعد التحقق
 let r=await runPreload({ls:{ls_db2:'{"v":2}',ls_backups:'[1]',ls_lang:"ar"}});
 ok(r.w.__KA_PRE&&r.w.__KA_PRE.ok&&r.w.__KA_PRE.kv.ls_db2==='{"v":2}',"first run: data handed to app from IndexedDB");
 ok(r.idb.db.store.get("ls_db2")==='{"v":2}'&&r.idb.db.store.get("ls_backups")==='[1]',"first run: copied into IndexedDB");
 ok(r.w.localStorage.getItem("ls_db2")===null&&r.w.localStorage.getItem("ls_backups")===null,"first run: old localStorage copies removed after verification");
 ok(r.w.localStorage.getItem("ls_lang")==="ar","other localStorage keys untouched");
 ok(!!r.script,"app files loaded after preload");
 // 2) تشغيل لاحق: القراءة من IndexedDB
 r=await runPreload({idbOpt:{init:[["ls_db2",'{"v":2,"x":1}']]}});
 ok(r.w.__KA_PRE&&r.w.__KA_PRE.kv.ls_db2==='{"v":2,"x":1}',"later run: reads from IndexedDB");
 // 3) نسخة localStorage لها الأولوية (كتابة احتياطية بعد فشل سابق)
 r=await runPreload({ls:{ls_db2:"NEW"},idbOpt:{init:[["ls_db2","OLD"]]}});
 ok(r.w.__KA_PRE.kv.ls_db2==="NEW"&&r.idb.db.store.get("ls_db2")==="NEW","localStorage copy wins over older IndexedDB and is moved in");
 // 4) لا IndexedDB: رجوع كامل للوضع القديم
 r=await runPreload({idb:false,ls:{ls_db2:"KEEP"}});
 ok(r.w.__KA_PRE===null&&!!r.script&&r.w.localStorage.getItem("ls_db2")==="KEEP","no IndexedDB: falls back, data untouched, app still loads");
 // 5) فشل الفتح
 r=await runPreload({idbOpt:{failOpen:true},ls:{ls_db2:"KEEP"}});
 ok(r.w.__KA_PRE===null&&!!r.script&&r.w.localStorage.getItem("ls_db2")==="KEEP","open error: falls back, data untouched");
 // 6) فشل الكتابة أثناء الهجرة: لا نحذف شيئًا
 r=await runPreload({idbOpt:{failPut:true},ls:{ls_db2:"KEEP"}});
 ok(r.w.__KA_PRE===null&&r.w.localStorage.getItem("ls_db2")==="KEEP","write error during migration: nothing deleted");
 // 7) فشل التحقق (قراءة مختلفة): لا نحذف شيئًا
 r=await runPreload({idbOpt:{corruptRead:true},ls:{ls_db2:"KEEP"}});
 ok(r.w.__KA_PRE===null&&r.w.localStorage.getItem("ls_db2")==="KEEP","verification mismatch: nothing deleted");
 // 7b) بدون مفتاح التشغيل: لا يُلمس شيء (السلوك القديم)
 r=await runPreload({flag:false,ls:{ls_db2:"KEEP"}});
 ok(r.w.__KA_PRE===null&&r.w.localStorage.getItem("ls_db2")==="KEEP"&&r.idb.db.store.size===0&&!!r.script,"no flag: IndexedDB untouched, old behaviour, app loads");
 // 7c) ?idb=1 يفعّل ويحفظ المفتاح
 r=await runPreload({flag:false,query:"?idb=1",ls:{ls_db2:"MOVE"}});
 ok(r.w.__KA_PRE&&r.w.__KA_PRE.ok&&r.w.localStorage.getItem("ls_idb")==="1"&&r.idb.db.store.get("ls_db2")==="MOVE","?idb=1 turns it on and remembers it");
 // 8) طبقة KV داخل التطبيق مع IndexedDB
 const html=fs.readFileSync(process.argv[2],"utf8");const idb=mkIdb();
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};w.__KA_PRE={ok:true,kv:{}};w.__KA_DB=idb.db}});
 const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);
 $("#lu").value="u4";$("#lp").value="4444";w.doLogin();await wait(50);
 ok(E("KV.idb")===true,"app runs in IndexedDB mode");
 E("S.settings.venue='IDB TEST';save()");await wait(50);
 ok(/IDB TEST/.test(idb.db.store.get("ls_db2")||""),"save() writes the database to IndexedDB");
 ok(w.localStorage.getItem("ls_db2")===null,"database is not stored in localStorage");
 E("makeBackup('manual')");await wait(50);
 ok(E("getBackups().length")>=1&&/\[/.test(idb.db.store.get("ls_backups")||""),"backups live in IndexedDB too");
 E("for(let i=0;i<20;i++){S.settings.venue='v'+i;save()}");await wait(80);
 ok(/v19/.test(idb.db.store.get("ls_db2")),"rapid saves coalesce and the latest state wins");
 ok(/IndexedDB/.test(E("t('stIdb')")),"storage page shows IndexedDB state");
 process.exit(bad?1:0);
})();
