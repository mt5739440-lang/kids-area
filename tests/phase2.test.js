// المرحلة 2: استقرار المزامنة والتخزين. node tests/phase2.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const html=fs.readFileSync(process.argv[2],"utf8"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
function boot(pre,fetchImpl){
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};if(fetchImpl)w.fetch=fetchImpl;if(pre)pre(w)}});
 const w=dom.window;w.eval("window.printHTML=function(){};window.printA4=function(){}");return {w,$:s=>w.document.querySelector(s),E:c=>w.eval(c)};
}
const login=(d,id,pin)=>{if(d.E("me"))d.w.logout();d.$("#lu").value=id;d.$("#lp").value=pin;d.w.doLogin()};
(async()=>{
 // 1) KV.idle ينتظر انتهاء كتابة IndexedDB قبل إعادة التحميل
 {let done=0;const A=boot(w=>{w.__KA_PRE={ok:true,kv:{}};w.__KA_DB={transaction(){const tx={objectStore:()=>({put(){},delete(){}})};setTimeout(()=>{done++;tx.oncomplete&&tx.oncomplete()},150);return tx}}});
  await sleep(300);const n0=done;A.E("KV.set('ls_db2','payload')");const t0=Date.now();await A.E("KV.idle()");
  ok(done>n0&&Date.now()-t0>=100,"KV.idle waits for the pending IndexedDB write");
  const B=boot();const t1=Date.now();await B.E("KV.idle()");ok(Date.now()-t1<50,"KV.idle returns at once without IndexedDB");}
 // 2) syApply: صفوف فرع جديد قبل _meta (نفس الدفعة ودفعة سابقة)
 {const A=boot();const v=id=>({collection:"visits",id:"b9:"+id,branch_id:"b9",data:{id:id,status:"in"},deleted:false,updated_at:"2026-12-01T00:00:00Z"});
  const meta={collection:"_meta",id:"branches",branch_id:null,data:{_w:[{id:"b1",name:"a"},{id:"b2",name:"b"},{id:"b9",name:"n"}]},deleted:false,updated_at:"2026-12-01T00:00:01Z"};
  A.w.syApply([v("v1"),meta]);ok(A.E("(DB.byBranch.b9&&DB.byBranch.b9.visits||[]).some(x=>x.id==='v1')"),"branch rows before _meta in the same batch are applied");
  const B=boot();B.w.syApply([v("v2")]);ok(B.E("!DB.byBranch.b9")&&B.E("SYORPH.length")===1,"row of an unknown branch is held, not dropped");
  B.w.syApply([meta]);ok(B.E("(DB.byBranch.b9.visits||[]).some(x=>x.id==='v2')")&&B.E("SYORPH.length")===0,"held row applied after _meta arrives in a later batch");}
 // 3) syJoinDB: خطأ شبكة أثناء السحب ≠ قاعدة فارغة، والبيانات المحلية لا تتغير
 const mk=(docsHandler)=>async(url,req)=>{req=req||{};const u=new URL(url),p=u.pathname,res=(s,b)=>({ok:s>=200&&s<300,status:s,text:async()=>b===undefined?"":JSON.stringify(b)});
  if(p==="/auth/v1/token")return res(200,{access_token:"tok:ops@x.com:1",refresh_token:"r",expires_in:3600});
  if(p==="/rest/v1/branches")return res(200,[{id:"b1"},{id:"b2"}]);
  if(p==="/rest/v1/staff")return res(200,[{role:"ops",branch_id:null,active:true}]);
  if(p==="/rest/v1/docs"&&req.method==="GET")return docsHandler(u,res);
  return res(404,{})};
 const joinUI=d=>{d.w.eval("views.backupBody()");d.$("#syu").value="https://proj.supabase.co";d.$("#syk").value="k";d.$("#sye").value="ops@x.com";d.$("#syp").value="pw1"};
 {const C=boot(null,mk((u,res)=>res(500,{message:"boom"})));login(C,"u3","3333");joinUI(C);const before=C.E("DB.shared.users.length"),g0=C.E("DB.shared.guardians.length");
  await C.w.syJoinDB();
  ok(C.E("SY.on")===false&&C.E("DB.shared.users.length")===before&&C.E("DB.shared.guardians.length")===g0,"network error on join: local data kept, sync stays off");
  const msg=C.$("#symsg").textContent;ok(/تعذّر السحب/.test(msg)&&!/القاعدة فارغة/.test(msg),"network error reported as such (not as an empty database): "+msg);}
 // 4) نجاح الانضمام يفرّغ المجموعات الكائنية (balances/attendance/...) حتى لا تُرفع بيانات العرض
 {const row=(c,id,br,data)=>({collection:c,id:id,branch_id:br,data:data,deleted:false,updated_at:"2026-12-01T00:00:00Z"});
  const U=[row("users","u9",null,{id:"u9",name:"Boss",role:"admin",active:true,pinHash:"x",pinSalt:"y"})];
  const C=boot(null,mk((u,res)=>res(200,u.searchParams.get("or")||u.searchParams.get("updated_at")?[]:U)));login(C,"u3","3333");
  C.E("DB.shared.balances={g1:{pts:5,wallet:50}};DB.byBranch.b1.attendance={e1:{'2026-11-01':1}};DB.byBranch.b1.payrolls={m:{x:1}};DB.byBranch.b1.settings.venue='KEEP'");joinUI(C);
  await C.w.syJoinDB();await sleep(50);
  ok(C.E("DB.shared.users.length")===1&&C.E("DB.shared.users[0].id")==="u9","join pulled the server users");
  ok(C.E("Object.keys(DB.shared.balances).length")===0&&C.E("Object.keys(DB.byBranch.b1.attendance).length")===0&&C.E("Object.keys(DB.byBranch.b1.payrolls).length")===0,"demo object collections (balances, attendance, payrolls) wiped on join");
  ok(C.E("typeof DB.byBranch.b1.seq")==="object"&&C.E("DB.byBranch.b1.settings.venue")==="KEEP","seq and settings are kept");}
 // 5) تغيير الـPIN قبل مزامنته: يُجرَّب الرقم القديم بعد الجديد
 {const calls=[];
  const A=boot();A.E("SY.on=true;SY.tok='t';SY.url='http://x';SY.key='k'");
  login(A,"u4","4444");   // دخول بالرقم القديم (الذي يعرفه السيرفر في هذا الاختبار 4444 -> نجعله srvPin)
  const old=A.E("APIN");
  const f2=async(url,req)=>{const u=new URL(url),b=req&&req.body?JSON.parse(req.body):null;const res=(s,j)=>({ok:s<300,status:s,text:async()=>JSON.stringify(j)});
   if(u.pathname.includes("admin_write")){calls.push(b.p_pin);return res(200,b.p_pin===old?{ok:true}:{ok:false,err:"bad pin"})}return res(201,[])};
  A.w.fetch=f2;
  A.E("pinSet(me,'2222');SYQQ['users|u4']={collection:'users',id:'u4',branch_id:null,data:JSON.parse(JSON.stringify(me)),deleted:false};1");
  login(A,"u4","2222");   // دخول بالرقم الجديد قبل أن يعرفه السيرفر
  ok(A.E("APIN")==="2222"&&A.E("APINH.includes('"+old+"')"),"login with new PIN keeps the previous PIN in memory history");
  calls.length=0;await A.E("syPush()");
  ok(calls[0]==="2222"&&calls.includes(old),"push tries the new PIN, then the old one");
  ok(A.E("!SYQQ['users|u4']&&APIN")===old,"accepted old PIN completes the push and becomes the working PIN");}
 process.exit(bad?1:0);
})().catch(e=>{console.log("CRASH",e);process.exit(2)});
