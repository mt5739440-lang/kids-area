/* تحميل التخزين (اختياري بمفتاح ?idb=1): يقرأ IndexedDB قبل ملفات src/js (لأنها تعمل بشكل متزامن) ثم يحمّلها بالترتيب.
   لمرة واحدة ينقل ls_db2 و ls_backups من localStorage إلى IndexedDB مع التحقق قبل حذف النسخة القديمة.
   عند أي مشكلة (لا IndexedDB، فشل، مهلة) يعمل التطبيق على localStorage كما كان تمامًا. */
(function(){
 /* ملفات التطبيق بالترتيب (تُنفَّذ بنفس الترتيب). تُراجَع مع sw.js وsrc/js بواسطة tests/modules.test.js */
 var JS=["js/01-i18n.js","js/02-core.js","js/03-visits.js","js/04-pos.js","js/05-parties.js","js/06-hr.js","js/07-ops.js","js/08-reports.js","js/09-branches.js","js/10-sync.js","js/11-launch-import.js","js/12-extras.js","js/13-loyalty-keyboard.js","js/14-security.js"];
 var KEYS=["ls_db2","ls_backups"],NAME="ka-store",done=false,timer;
 function boot(pre){if(done)return;done=true;clearTimeout(timer);window.__KA_PRE=pre||null;JS.forEach(function(f){var s=document.createElement("script");s.src=f;s.async=false;document.body.appendChild(s)})}
 timer=setTimeout(function(){boot(null)},4000);
 function ready(db,kv){if(done)return;window.__KA_DB=db;try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}boot({ok:true,kv:kv})}
 function migrate(db,kv){
  if(done)return;   // المهلة انتهت والتطبيق يعمل على localStorage: لا نلمس التخزين من الخلفية
  /* أي نسخة موجودة في localStorage لها الأولوية: إما هجرة أولى أو كتابة احتياطية بعد فشل IndexedDB */
  var mv=[];
  try{KEYS.forEach(function(k){var v=localStorage.getItem(k);if(v!=null){kv[k]=v;mv.push(k)}})}catch(e){}
  if(!mv.length){ready(db,kv);return}
  var tx;try{tx=db.transaction("kv","readwrite");mv.forEach(function(k){tx.objectStore("kv").put(kv[k],k)})}catch(e){boot(null);return}
  tx.oncomplete=function(){
   if(done)return;
   var t2,n=mv.length,bad=false;
   try{t2=db.transaction("kv","readonly")}catch(e){boot(null);return}
   mv.forEach(function(k){var g=t2.objectStore("kv").get(k);
    g.onsuccess=function(){if(done)return;if(g.result!==kv[k])bad=true;if(--n===0){if(bad){boot(null);return}try{mv.forEach(function(k){localStorage.removeItem(k)})}catch(e){}ready(db,kv)}};
    g.onerror=function(){boot(null)}})};
  tx.onerror=tx.onabort=function(){boot(null)};
 }
 try{
  /* مفتاح التشغيل: لا يُفعَّل IndexedDB إلا في متصفح فُتح مرة بـ ?idb=1 (يُحفظ بعدها). بدونه: السلوك القديم كما هو. */
  var q=/[?&]idb=1(&|$)/.test(location.search),on=q;
  try{if(q)localStorage.setItem("ls_idb","1")}catch(e){}
  try{on=q||localStorage.getItem("ls_idb")==="1"}catch(e){}
  if(!on||!window.indexedDB){boot(null);return}
  var rq=window.indexedDB.open(NAME,1);
  rq.onupgradeneeded=function(){try{rq.result.createObjectStore("kv")}catch(e){}};
  rq.onerror=rq.onblocked=function(){boot(null)};
  rq.onsuccess=function(){
   if(done){try{rq.result.close()}catch(e){}return}
   var db=rq.result,kv={},n=KEYS.length,tx;
   try{tx=db.transaction("kv","readonly")}catch(e){boot(null);return}
   KEYS.forEach(function(k){var g=tx.objectStore("kv").get(k);
    g.onsuccess=function(){if(done)return;if(g.result!=null)kv[k]=g.result;if(--n===0)migrate(db,kv)};
    g.onerror=function(){boot(null)}});
  };
 }catch(e){boot(null)}
})();
