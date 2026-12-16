"use strict";
/* ============ Phase 10: shared database sync (Supabase) ============ */
Object.assign(D,{
 syTitle:["قاعدة البيانات المشتركة (Supabase)","Shared database (Supabase)"],
 syUrl:["عنوان المشروع (Project URL)","Project URL"],syKey:["المفتاح العام (publishable key)","Publishable key"],
 syEmail:["بريد حساب الجهاز","Device account email"],syPass:["كلمة مرور حساب الجهاز","Device account password"],
 syTest:["اختبار الاتصال","Test connection"],syUp:["رفع بياناتي (أول جهاز)","Upload my data (first device)"],
 syJoin:["سحب البيانات من القاعدة (جهاز آخر)","Download from database (other device)"],
 syNow:["مزامنة الآن","Sync now"],syOff:["فصل عن القاعدة","Disconnect"],
 syOk:["متزامن","Synced"],syPend:["قيد الرفع","Pending"],syOffl:["دون اتصال","Offline"],syAuth:["سجّل الدخول من جديد","Sign in again"],
 syLast:["آخر مزامنة","Last sync"],syQueue:["عمليات بانتظار الرفع","Waiting to upload"],syNever:["لم تتم بعد","Never"],
 syConnOk:["الاتصال سليم","Connection OK"],syNoTable:["الجداول غير موجودة: شغّل ملف المخطط في SQL Editor","Tables missing: run the schema file in SQL Editor"],
 syNoStaff:["الحساب غير مربوط بجدول staff (انظر ملف الصلاحيات)","Account is not linked to the staff table"],
 syBadLogin:["بيانات الدخول غير صحيحة","Wrong email or password"],syFill:["أكمل الحقول أولًا","Fill all fields first"],
 syEmpty:["القاعدة فارغة: ارفع البيانات من الجهاز الأول أولًا","Database is empty: upload from the first device first"],
 syConfUp:["سيتم رفع كل بيانات هذا الجهاز للقاعدة. متابعة؟","Upload all data from this device? Continue?"],
 syConfJoin:["سيتم استبدال بيانات هذا الجهاز ببيانات القاعدة. متابعة؟","This device's data will be replaced by the database. Continue?"],
 syWarn:["كل جهاز يدخل بحساب Supabase خاص به (لكل فرع حساب، وللإدارة حساب). الرموز السرية للتطبيق محفوظة بتجزئة أحادية الاتجاه (hash + salt) وليست نصًا صريحًا، لكنها 4 أرقام فقط.","Each device signs in with its own Supabase account. App PINs are stored as one-way salted hashes, not plain text, but they are only 4 digits."]
});
const SYK="ls_sync",SYQ="ls_sync_q",SYH="ls_sync_h";
function syLoad(k,d){try{const v=JSON.parse(localStorage.getItem(k)||"null");return v||d}catch(e){return d}}
let SY=syLoad(SYK,{url:"",key:"",email:"",on:false,tok:null,ref:null,lastPull:"",last:0,err:""});
let SYQQ=syLoad(SYQ,{}),SYHH=syLoad(SYH,{});
let SYSTAT="off",syBusy=false,syTm=null;
function sySave(){try{localStorage.setItem(SYK,JSON.stringify(SY));localStorage.setItem(SYQ,JSON.stringify(SYQQ));localStorage.setItem(SYH,JSON.stringify(SYHH))}catch(e){}}
function canon(v){if(v===null||typeof v!=="object")return JSON.stringify(v)+"";if(Array.isArray(v))return "["+v.map(canon).join(",")+"]";return "{"+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+":"+canon(v[k])).join(",")+"}"}
function hsh(s){let h=5381,i=s.length;while(i)h=(h*33)^s.charCodeAt(--i);return (h>>>0).toString(36)+":"+s.length}
function syItemized(v){return Array.isArray(v)&&v.every(x=>x&&typeof x==="object"&&typeof x.id==="string"&&x.id.indexOf("|")<0)}
function syEach(fn){
 fn("_meta","branches",null,{_w:DB.branches});
 const scan=(obj,br)=>Object.keys(obj).forEach(k=>{const v=obj[k],pre=br?br+":":"";
  if(v===undefined)return;
  if(syItemized(v))v.forEach(x=>fn(k,pre+x.id,br,x));else fn(k,pre+"_",br,{_w:v})});
 scan(DB.shared,null);DB.branches.forEach(b=>{if(syAllowed(b.id))scan(DB.byBranch[b.id]||{},b.id)});
}
function syAllowed(b){return !SY.branch||b===SY.branch}
function syBr(id){const i=id.indexOf(":");if(i<0)return null;const b=id.slice(0,i);return DB.branches.some(x=>x.id===b)?b:null}
function syDiff(){
 syncOut();const seen={};
 syEach((c,id,br,d)=>{const key=c+"|"+id;seen[key]=1;const h=hsh(canon(d));
  if(SYHH[key]!==h){SYQQ[key]={collection:c,id:id,branch_id:br,data:d,deleted:false,ts:Date.now()};SYHH[key]=h}});
 Object.keys(SYHH).forEach(key=>{if(!seen[key]){const i=key.indexOf("|"),c=key.slice(0,i),id=key.slice(i+1);
  if(id.slice(-2)===":_"||id==="_"||c==="_meta"||!syAllowed(syBr(id)||SY.branch||null)&&syBr(id)){return}
  SYQQ[key]={collection:c,id:id,branch_id:syBr(id),data:{},deleted:true,ts:Date.now()};delete SYHH[key]}});
}
async function syReq(m,path,body,hdr){
 const go=()=>{const h=Object.assign({apikey:SY.key,"Content-Type":"application/json"},hdr||{});if(SY.tok)h.Authorization="Bearer "+SY.tok;
  return fetch(SY.url.replace(/\/+$/,"")+path,{method:m,headers:h,body:body?JSON.stringify(body):undefined})};
 let r=await go();
 if(r.status===401&&SY.ref&&path.indexOf("/auth/")<0){if(await syRefresh())r=await go()}
 const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){}
 return {ok:r.ok,status:r.status,json:j,text:txt};
}
async function syRefresh(){
 try{const r=await syReq("POST","/auth/v1/token?grant_type=refresh_token",{refresh_token:SY.ref});
  if(r.ok&&r.json&&r.json.access_token){SY.tok=r.json.access_token;SY.ref=r.json.refresh_token||SY.ref;sySave();return true}}catch(e){}
 SY.tok=null;SY.ref=null;sySave();return false;
}
async function syLogin(email,pw){
 SY.tok=null;const r=await syReq("POST","/auth/v1/token?grant_type=password",{email:email,password:pw});
 if(!r.ok||!r.json||!r.json.access_token)return false;
 SY.tok=r.json.access_token;SY.ref=r.json.refresh_token||null;SY.email=email;sySave();return true;
}
let APIN=null,APINH=[]; /* رقم المدير في الذاكرة فقط (لا يُحفظ) لإرسال تعديلات المستخدمين عبر دالة السيرفر. APINH: آخر أرقام استُخدمت (حتى 3) لأن المدير قد يغيّر رقمه قبل أن يعرف السيرفر الـ hash الجديد */
function apinRemember(v){if(!v)return;APINH=APINH.filter(x=>x!==v);APINH.unshift(v);if(APINH.length>3)APINH.length=3}
function apinAsk(){
 const m=$("#modal");if(!m||!m.hidden||Date.now()-(window._apAsk||0)<300000)return;window._apAsk=Date.now();
 modal("<h3>"+t("apinTitle")+'</h3><p class="muted">'+t("apinHint")+'</p><label>'+t("pinLbl")+'<input id="apin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" onkeydown="if(event.key===\'Enter\')apinOk()"></label><div class="row"><button class="btn pri" onclick="apinOk()">'+t("apinGo")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
 setTimeout(()=>{const e=$("#apin");if(e)e.focus()},50)}
function apinOk(){const v=norm(($("#apin")||{}).value||"");
 if(!/^\d{4}$/.test(v)){toast(t("setupPin4"));return}
 /* لا نشترط مطابقة الرقم محليًا: قد يكون الرقم القديم قبل تغييره وهو ما يعرفه السيرفر. القرار للسيرفر (مع قفل المحاولات) */
 APIN=v;apinRemember(v);closeModal();if(typeof syRun==="function")syRun()}
async function syPushUsers(){
 const ks=Object.keys(SYQQ).filter(k=>SYQQ[k].collection==="users");if(!ks.length){APINH=[];return}
 if(!me||(me.role!=="admin"&&me.role!=="ops"))return;
 const cand=[];[APIN].concat(APINH).forEach(p=>{if(p&&cand.indexOf(p)<0)cand.push(p)});
 if(!cand.length){apinAsk();return}
 const objs=ks.map(k=>SYQQ[k]),rows=objs.map(q=>({collection:"users",id:q.id,branch_id:q.branch_id||"",data:q.data,deleted:!!q.deleted}));
 let r=null,used=null;
 for(const p of cand){   /* نجرّب الرقم الحالي ثم القديم (حتى 3 محاولات): مدير غيّر رقمه ولم يُرسَل التغيير بعد */
  r=await syReq("POST","/rest/v1/rpc/admin_write",{p_pin:p,p_rows:rows});
  if(!r.ok)break;
  if(r.json&&r.json.ok){used=p;break}
  if(!(r.json&&r.json.err==="bad pin"))break;
 }
 if(r.status===404){ /* السيرفر قبل 09: كتابة مباشرة كما كان */
  const d=await syReq("POST","/rest/v1/docs?on_conflict=collection,id",objs.map(q=>({collection:q.collection,id:q.id,branch_id:q.branch_id,data:q.data,deleted:q.deleted})),{Prefer:"resolution=merge-duplicates,return=minimal"});
  if(!d.ok)throw d;ks.forEach((k,j)=>{if(SYQQ[k]===objs[j])delete SYQQ[k]});sySave();return}
 if(!r.ok)throw r;
 if(used){APIN=used;APINH=[used];ks.forEach((k,j)=>{if(SYQQ[k]===objs[j])delete SYQQ[k]});sySave();return}
 if(r.json&&r.json.err==="bad pin"){APIN=null;APINH=[]}
 if(Date.now()-(window._uw||0)>60000){window._uw=Date.now();toast(t("usrSrvNo"))}
}
async function syPush(){
 try{await syPushUsers()}catch(e){if(e&&e.status===401)throw e}
 const keys=Object.keys(SYQQ).filter(k=>SYQQ[k].collection!=="users");
 for(let i=0;i<keys.length;i+=200){const part=keys.slice(i,i+200),objs=part.map(k=>SYQQ[k]);
  const r=await syReq("POST","/rest/v1/docs?on_conflict=collection,id",objs.map(q=>({collection:q.collection,id:q.id,branch_id:q.branch_id,data:q.data,deleted:q.deleted})),{Prefer:"resolution=merge-duplicates,return=minimal"});
  if(!r.ok){
   if(r.text&&r.text.indexOf("financial records cannot be deleted")>=0){ /* حارس الأموال: نُسقط طلبات إخفاء الفواتير/الورديات/المرتجعات ونكمل */
    const MONEY={invoices:1,shifts:1,refunds:1};let dropped=0;
    part.forEach((k,j)=>{const q=objs[j];if(q.deleted&&MONEY[q.collection]&&SYQQ[k]===q){delete SYQQ[k];delete SYHH[k];dropped++}});
    sySave();if(dropped){toast(t("moneyKeep"));return syPush()}}
   throw r}
  part.forEach((k,j)=>{if(SYQQ[k]===objs[j])delete SYQQ[k]});sySave();}
}
let SYORPH=[];   /* صفوف فرع لم يصل سطر _meta الخاص به بعد: نعيد محاولتها في الدفعة التالية بدل إسقاطها نهائيًا */
function syApply(rows){
 let changed=false;
 rows=SYORPH.splice(0).concat(rows).sort((a,b)=>(a.collection==="_meta"?0:1)-(b.collection==="_meta"?0:1));   /* _meta أولًا: ينشئ الفروع الجديدة قبل صفوفها (الترتيب ثابت) */
 rows.forEach(row=>{
  const key=row.collection+"|"+row.id;if(SYQQ[key])return;
  const c=row.collection,id=row.id;
  if(c==="_meta"){const h=hsh(canon(row.data));if(SYHH[key]===h)return;
   const bs=row.data&&row.data._w;if(Array.isArray(bs)&&bs.length){DB.branches=bs;bs.forEach(b=>{if(!DB.byBranch[b.id]){const any=DB.byBranch[Object.keys(DB.byBranch)[0]];DB.byBranch[b.id]=blankBranchState(any,true)}});changed=true}
   SYHH[key]=h;return}
  const br=row.branch_id||null,store=br?DB.byBranch[br]:DB.shared;if(!store){if(br&&SYORPH.length<5000)SYORPH.push(row);return}
  const pre=br?br+":":"";
  if(id===pre+"_"){const h=hsh(canon(row.data));if(SYHH[key]===h)return;
   let nv=row.data?row.data._w:undefined;
   if(c==="seq"&&nv&&store.seq&&typeof nv==="object"){const cur=store.seq;Object.keys(cur).forEach(k=>{if(typeof cur[k]==="number"&&typeof nv[k]==="number")nv[k]=Math.max(nv[k],cur[k]);else if(nv[k]===undefined)nv[k]=cur[k]})}
   if((c==="audit"||c==="couponUses")&&Array.isArray(nv)){/* كتلة قديمة من جهاز لم يُحدَّث: ندمجها بدل أن تطمس السجلات الفردية */
    legIds(nv,c==="audit"?(a=>a.user+"|"+a.action+"|"+a.details):(a=>a.code+"|"+a.gid+"|"+a.inv),c==="audit"?"ts":"at");
    const cur=Array.isArray(store[c])?store[c]:[],ids=new Set(cur.map(x=>x.id));nv.forEach(x=>{if(!ids.has(x.id))cur.push(x)});nv=cur}
   store[c]=nv;SYHH[key]=h;changed=true;return}
  const iid=id.slice(pre.length);if(!Array.isArray(store[c]))store[c]=[];
  const arr=store[c],ix=arr.findIndex(x=>x.id===iid);
  if(row.deleted){if(ix>=0){arr.splice(ix,1);changed=true}delete SYHH[key];return}
  const h=hsh(canon(row.data));if(SYHH[key]===h&&ix>=0)return;
  if(ix>=0)arr[ix]=row.data;else arr.push(row.data);SYHH[key]=h;changed=true;
 });
 return changed;
}
let SY_PAGE=1000;
async function syPull(){
 let since=SY.lastPull?new Date(Date.parse(SY.lastPull)-10000).toISOString():"",changed=false,cur=null,maxTs=SY.lastPull;
 /* ترقيم بمؤشر (keyset/cursor): كل صفحة تبدأ بعد آخر صف (updated_at, collection, id) بدل offset، فلا يضيع صف ولا يتكرر لو تغيّرت البيانات أثناء السحب */
 for(;;){
  let q="/rest/v1/docs?select=collection,id,branch_id,data,deleted,updated_at&order=updated_at.asc,collection.asc,id.asc&limit="+SY_PAGE;
  if(cur){const Q=v=>'"'+String(v).replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'"';
   q+="&or="+encodeURIComponent("(updated_at.gt."+Q(cur.ts)+",and(updated_at.eq."+Q(cur.ts)+",collection.gt."+Q(cur.c)+"),and(updated_at.eq."+Q(cur.ts)+",collection.eq."+Q(cur.c)+",id.gt."+Q(cur.id)+"))")}
  else if(since)q+="&updated_at=gte."+encodeURIComponent(since);
  const r=await syReq("GET",q);if(!r.ok)throw r;const rows=r.json||[];
  if(syApply(rows))changed=true;
  rows.forEach(x=>{if(!maxTs||x.updated_at>maxTs)maxTs=x.updated_at});
  if(rows.length<SY_PAGE)break;
  const L=rows[rows.length-1];cur={ts:L.updated_at,c:L.collection,id:L.id};
 }
 SY.lastPull=maxTs;
 if(changed){S=compose(CUR);migrate(S);if(me){const u=S.users.find(x=>x.id===me.id&&x.active);if(u)me=u}
  try{KV.set(DBKEY,JSON.stringify(DB))}catch(e){}
  if(me&&$("#modal")&&$("#modal").hidden&&!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))render()}
 return changed;
}
/* حارس الخروج: قبل تسجيل خروج (فردي أو جماعي) نسحب أحدث بيانات؛ لو الزيارة خرجت من جهاز آخر لا نُصدر فاتورة ثانية */
async function coFresh(ids){
 if(SY.on){try{await syPull()}catch(e){}}
 const bad=ids.some(id=>{const v=S.visits.find(x=>x.id===id);return !v||v.status!=="in"});
 if(bad){toast(t("coAlready"));closeModal();render()}
 return !bad;
}
let coLock=false;   /* ضغطتان سريعتان أثناء انتظار السحب: الثانية تُتجاهل */
{const _cc=confirmCheckout,_cg=confirmGroupCheckout;   // بدون مزامنة يعمل الأصل فورًا كما كان
 confirmCheckout=function(){const o=window._co,a=arguments,me_=this;if(!SY.on||!o||!o.id)return _cc.apply(me_,a);
  if(coLock)return;coLock=true;
  return coFresh([o.id]).then(ok=>{if(ok)return _cc.apply(me_,a)}).finally(()=>{coLock=false})};
 confirmGroupCheckout=function(){const o=window._co,a=arguments,me_=this;if(!SY.on||!o||!o.group)return _cg.apply(me_,a);
  if(coLock)return;coLock=true;
  return coFresh(o.items.map(it=>it.v.id)).then(ok=>{if(!ok)return;o.items.forEach(it=>{it.v=S.visits.find(x=>x.id===it.v.id)||it.v});return _cg.apply(me_,a)}).finally(()=>{coLock=false})}}
async function syRun(){
 if(!SY.on||syBusy)return;syBusy=true;
 try{
  syDiff();sySave();
  if(!SY.tok)throw {status:401};
  await syPush();await syPull();syDiff();sySave();
  SY.last=Date.now();SY.err="";SYSTAT=Object.keys(SYQQ).length?"pend":"ok";
  try{await syBlocks()}catch(e){}
 }catch(e){SY.err=(e&&e.status)?("HTTP "+e.status):"offline";SYSTAT=(e&&e.status===401)?"auth":((e&&e.status)?"pend":"off")}
 finally{syBusy=false;sySave();syPaint()}
}
function syKick(){if(!SY.on)return;clearTimeout(syTm);syTm=setTimeout(syRun,1500)}
function syChipTxt(){const n=Object.keys(SYQQ).length;const m={ok:"● "+t("syOk"),pend:"⏳ "+t("syPend")+" ("+n+")",off:"⚠ "+t("syOffl")+(n?" ("+n+")":""),auth:"⚠ "+t("syAuth")};return m[SYSTAT]||""}
function syChip(){return SY.on?'<span class="who" id="sychip">'+syChipTxt()+"</span>":""}
function hdrH(){const hd=document.querySelector("header");if(hd)document.documentElement.style.setProperty("--hh",hd.offsetHeight+"px")}
try{window.addEventListener("resize",hdrH);window.addEventListener("orientationchange",hdrH)}catch(e){}
function syPaint(){const e=document.getElementById("sychip");if(e){e.textContent=syChipTxt();hdrH()}const c=document.getElementById("sycard");if(c&&me&&can("settings")&&!(document.activeElement&&/INPUT/.test(document.activeElement.tagName)))c.outerHTML=syCard()}
function syFields(){const g=i=>($("#"+i)?$("#"+i).value.trim():"");return {url:g("syu"),key:g("syk"),email:g("sye"),pw:$("#syp")?$("#syp").value:""}}
function syMsg(m){const e=$("#symsg");if(e)e.textContent=m;else toast(m)}
async function syCheck(f){
 if(!f.url||!f.key||!f.email||!f.pw){syMsg(t("syFill"));return false}
 SY.url=f.url;SY.key=f.key;
 let ok=false;try{ok=await syLogin(f.email,f.pw)}catch(e){syMsg(t("syOffl")+" — "+(e&&e.message?e.message:"")+" ("+location.protocol+")");return false}
 if(!ok){syMsg(t("syBadLogin"));return false}
 const b=await syReq("GET","/rest/v1/branches?select=id");
 if(!b.ok){syMsg(b.status===404||(b.json&&b.json.code==="PGRST205")?t("syNoTable"):"HTTP "+b.status+(b.json&&(b.json.message||b.json.hint)?" — "+(b.json.message||"")+" "+(b.json.hint||""):""));return false}
 const s=await syReq("GET","/rest/v1/staff?select=role,branch_id,active");
 if(!s.ok){syMsg("HTTP "+s.status+(s.json&&s.json.message?" — "+s.json.message:""));return false}
 if(!s.json||!s.json.length){syMsg(t("syNoStaff"));return false}
 SY.branch=s.json[0].branch_id||null;sySave();syMsg(t("syConnOk")+" — "+s.json[0].role+(s.json[0].branch_id?" / "+s.json[0].branch_id:" / all"));return true;
}
async function syTest(){if(!can("settings"))return;await syCheck(syFields())}
async function syUpload(){
 if(!can("settings"))return;const f=syFields();if(!(await syCheck(f)))return;
 if(!confirm(t("syConfUp")))return;
 SYHH={};SYQQ={};SY.lastPull="";SY.on=true;log("sync upload","");save();syDiff();sySave();await syRun();render();
}
async function syJoinDB(){
 if(!can("settings")&&!setupNeeded())return;const f=syFields();if(!(await syCheck(f)))return;
 {const pn=Object.keys(SYQQ).length;if(!confirm(t("syConfJoin")+(pn?"\n\n⚠ "+t("syLose").replace("#",pn):"")))return}
 const keep=JSON.stringify(DB),qk=JSON.stringify(SYQQ),hk=JSON.stringify(SYHH);
 const OBJC={balances:1,roster:1,attendance:1,qcLogs:1,payrolls:1,taskLogs:1,evals:1};   /* مجموعات على شكل كائن (غير seq/settings): تُفرَّغ أيضًا كي لا تُرفع بيانات العرض التجريبي للقاعدة الجديدة */
 const wipe=o=>Object.keys(o).forEach(k=>{if(Array.isArray(o[k]))o[k]=[];else if(OBJC[k]&&o[k]&&typeof o[k]==='object')o[k]={}});
 wipe(DB.shared);DB.branches.forEach(b=>wipe(DB.byBranch[b.id]));
 SYHH={};SYQQ={};SYORPH=[];SY.lastPull="";SY.on=true;
 let perr=null;try{await syPull()}catch(e){perr=e||true}
 if(perr||!DB.shared.users||!DB.shared.users.length){DB=JSON.parse(keep);SYQQ=JSON.parse(qk);SYHH=JSON.parse(hk);SY.on=false;SY.lastPull="";S=compose(CUR);
  syMsg(perr?t("syJoinNet")+(perr&&perr.status?" ("+perr.status+")":""):t("syEmpty"));return}   /* خطأ شبكة/صلاحيات ≠ قاعدة فارغة: لا نعرض رسالة مضلِّلة ولا نكمل بسحب ناقص */
 if(!DB.branches.some(b=>b.id===CUR))CUR=DB.branches[0].id;
 S=compose(CUR);migrate(S);try{sessionStorage.removeItem("ls_user")}catch(e){}
 BLK={};blkSave();   // كتل الأرقام المحجوزة تخص القاعدة القديمة
 me=null;save();SY.err="";SYSTAT="ok";sySave();
 await KV.idle();   /* في وضع IndexedDB الكتابة غير متزامنة: ننتظر انتهاءها قبل إعادة التحميل وإلا تضيع البيانات المسحوبة */
 location.reload();
}
function syNow(){if(!can("settings"))return;syRun()}
function syDisconnect(){if(!can("settings"))return;SY.on=false;SY.tok=null;SY.ref=null;SYQQ={};SYHH={};SY.lastPull="";SYSTAT="off";BLK={};blkSave();SYORPH=[];sySave();render()}
function syCard(){
 const n=Object.keys(SYQQ).length;
 return '<div class="card" id="sycard"><h3>'+t("syTitle")+'</h3><div class="muted">'+t("syWarn")+"</div>"+
 (SY.on?'<div class="muted" id="sybk">'+syBkTxt()+"</div>":"")+(SY.on?'<div class="kpis">'+kpi(t("syLast"),SY.last?fDate(SY.last)+" "+fTime(SY.last):t("syNever"))+kpi(t("syQueue"),n)+kpi("",syChipTxt())+"</div>":"")+
 '<label>'+t("syUrl")+'<input id="syu" dir="ltr" value="'+esc(SY.url)+'"></label><label>'+t("syKey")+'<input id="syk" dir="ltr" value="'+esc(SY.key)+'"></label>'+
 '<label>'+t("syEmail")+'<input id="sye" dir="ltr" value="'+esc(SY.email)+'"></label><label>'+t("syPass")+'<input id="syp" type="password" dir="ltr"></label>'+
 '<div class="muted" id="symsg"></div><div class="row"><button class="btn" onclick="syTest()">'+t("syTest")+'</button><button class="btn pri" onclick="syUpload()">'+t("syUp")+'</button><button class="btn" onclick="syJoinDB()">'+t("syJoin")+"</button>"+
 (SY.on?'<button class="btn" onclick="syNow()">'+t("syNow")+'</button><button class="btn" onclick="syDisconnect()">'+t("syOff")+"</button>":"")+"</div></div>";
}
{const _bb=branchBadge;branchBadge=function(){return syChip()+_bb()}}
{const _sv=save;save=function(){_sv.apply(this,arguments);syKick()}}
{const _bk=views.backupBody;views.backupBody=function(){_bk();if(can("settings"))(window._hT||$("#view")).insertAdjacentHTML("beforeend",syCard())}}
window.addEventListener("online",()=>syRun());
setInterval(syRun,30000);
if(SY.on){SYSTAT=Object.keys(SYQQ).length?"pend":"off";setTimeout(syRun,1200)}
