// تعديلات المستخدمين تمرّ عبر admin_write بـPIN المدير. node tests/admin-write.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
(async()=>{
 E("SY.on=true;SY.tok='t';SY.url='http://x';SY.key='k'");
 const calls=[];let mode="ok";
 w.fetch=async(url,req)=>{const p=new URL(url).pathname;const b=req&&req.body?JSON.parse(req.body):null;calls.push({p,b});
  const res=(s,j)=>({ok:s<300,status:s,text:async()=>JSON.stringify(j)});
  if(p==="/rest/v1/rpc/admin_write"){if(mode==="old")return res(404,{});if(mode==="bad")return res(200,{ok:false,err:"bad pin"});return res(200,{ok:true})}
  return res(201,[])};
 const q=()=>E("SYQQ['users|x']={collection:'users',id:'x',branch_id:null,data:{id:'x',role:'cashier'},deleted:false};SYQQ['visits|v']={collection:'visits',id:'v',branch_id:'b1',data:{id:'v'},deleted:false};1");
 // 1) كاشير بلا PIN: users تبقى في الطابور ولا تُرسل، والباقي يُرسل
 E("me={id:'c',role:'cashier'};APIN=null");q();await E("syPush()");
 ok(!calls.some(c=>c.p.includes("admin_write")),"cashier: no admin_write call");
 ok(!calls.some(c=>c.p==="/rest/v1/docs"&&c.b&&c.b.some(r=>r.collection==="users")),"cashier: users never POSTed directly");
 ok(E("!!SYQQ['users|x']")&&E("!SYQQ['visits|v']"),"cashier: users stay queued, visits pushed");
 // 2) مدير بـPIN صحيح
 calls.length=0;E("me={id:'a',role:'admin'};APIN='4821'");await E("syPush()");
 const c=calls.find(c=>c.p.includes("admin_write"));
 ok(c&&c.b.p_pin==="4821"&&c.b.p_rows.length===1&&c.b.p_rows[0].id==="x","admin: sent via admin_write with PIN");
 ok(E("!SYQQ['users|x']"),"admin: users dequeued after success");
 // 3) PIN مرفوض: يبقى في الطابور ويُمسح الـPIN
 q();mode="bad";await E("syPush()");
 ok(E("!!SYQQ['users|x']&&APIN===null"),"bad pin: stays queued, PIN dropped");
 // 4) سيرفر قديم (404): كتابة مباشرة كما كان
 calls.length=0;mode="old";E("APIN='4821'");await E("syPush()");
 ok(calls.some(c=>c.p==="/rest/v1/docs"&&c.b&&c.b.some(r=>r.collection==="users"))&&E("!SYQQ['users|x']"),"old server (404): falls back to direct write");
 // 5) مدير بلا PIN في الذاكرة: تظهر نافذة طلب PIN، وبعد إدخال صحيح يُرسل
 calls.length=0;mode="ok";q();E("me={id:'a',role:'admin'};pinSet(me,'4821');APIN=null;window._apAsk=0;closeModal()");
 await E("syPush()");
 ok(!$("#modal").hidden&&!!$("#apin"),"admin without PIN in memory: PIN dialog shown");
 mode="bad";$("#apin").value="9999";w.apinOk();await new Promise(r=>setTimeout(r,80));ok(E("APIN")===null,"wrong PIN: the server decides (bad pin clears it)");
 mode="ok";E("window._apAsk=0");await E("syPush()");
 $("#apin").value="4821";w.apinOk();ok(E("APIN")==="4821"&&$("#modal").hidden,"right PIN accepted, dialog closed");
 // 6) فشل إرسال المستخدمين (500) لا يوقف رفع الزيارات
 q();E("APIN='4821'");const f0=w.fetch;w.fetch=async(url,req)=>{const p=new URL(url).pathname;if(p.includes("admin_write"))return {ok:false,status:500,text:async()=>"{}"};return f0(url,req)};
 await E("syPush()");ok(E("!SYQQ['visits|v']&&!!SYQQ['users|x']"),"users failure does not block visits push");
 process.exit(bad?1:0);
})();
