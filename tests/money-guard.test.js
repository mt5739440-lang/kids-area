// حارس الأموال: رفض السيرفر لإخفاء الفواتير لا يعلّق الرفع، ومنع إعادة التعيين مع المزامنة. node tests/money-guard.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
(async()=>{
 E("SY.on=true;SY.tok='t';SY.url='http://x';SY.key='k'");
 let posts=[];
 w.fetch=async(url,req)=>{const b=req&&req.body?JSON.parse(req.body):null;posts.push(b);
  const res=(s,t)=>({ok:s<300,status:s,text:async()=>t});
  if(b&&b.some&&b.some(r=>r.deleted&&r.collection==="invoices"))return res(400,'{"message":"financial records cannot be deleted"}');
  return res(201,"[]")};
 E("SYQQ['invoices|i9']={collection:'invoices',id:'i9',branch_id:'b1',data:{},deleted:true};SYQQ['visits|v9']={collection:'visits',id:'v9',branch_id:'b1',data:{id:'v9'},deleted:false};1");
 await E("syPush()");
 ok(E("!SYQQ['invoices|i9']"),"rejected invoice deletion dropped from queue");
 ok(E("!SYQQ['visits|v9']")&&posts.some(b=>b&&b.some&&b.some(r=>r.id==="v9")),"other items in the batch still pushed");
 ok(/السيرفر/.test(($("#toast")||{}).textContent||""),"user told deletion was ignored");
 // إعادة التعيين ممنوعة مع المزامنة
 E("S.invoices.length>0||S.invoices.push({id:'keep',no:1,lines:[],total:1,payments:[],void:null})");const n=E("S.invoices.length");
 E("resetDemo()");ok(E("S.invoices.length")===n,"resetDemo refused while sync is on");
 E("SY.on=false");
 process.exit(bad?1:0);
})();
