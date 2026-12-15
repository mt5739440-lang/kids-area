const {JSDOM}=require("jsdom"),fs=require("fs");
let confirms=[],answer=true;
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=m=>{confirms.push(m);return answer};w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const fill=()=>E("S.audit.length=0;for(let i=0;i<40;i++)S.audit.push({ts:Date.now()-(40-i)*60000,user:i%2?'سارة':'علي',action:'act'+i,details:'d'+i,dev:'x'});window._af={u:'',q:'',from:'',to:'',pg:0};go('audit')");
fill();
ok(w.document.querySelectorAll("#view button.bad").length>=31,"admin sees a 🗑 button on each row + bulk button");
// per-row
const before=E("S.audit.length");
w.audDel(0);
ok(E("S.audit.length")===before-1+1,"one entry removed and one 'audit deleted' record added (net same count)");
ok(!E("S.audit.some(a=>a.action==='act39')"),"newest entry act39 deleted");
ok(E("S.audit[S.audit.length-1].action")==="audit deleted"&&/1/.test(E("S.audit[S.audit.length-1].details")),"deletion itself is recorded: "+E("S.audit[S.audit.length-1].details"));
ok(E("S.audit[S.audit.length-1].user")==="مدير"||E("S.audit[S.audit.length-1].user").length>0,"deletion record names who did it");
// can't delete the deletion record
E("go('audit')");const idx=E("auditList().findIndex(a=>a.action==='audit deleted')");
w.audDel(idx);ok(E("S.audit.some(a=>a.action==='audit deleted')"),"deletion record is protected (lock)");
// bulk by filter
E("_af.u='سارة';_af.pg=0;render()");const nS=E("S.audit.filter(a=>a.user==='سارة'&&a.action!=='audit deleted').length");
confirms=[];w.audDelShown();
ok(confirms.length===1&&confirms[0].includes(String(nS)),"bulk delete asks once with the count (filtered)");
ok(E("S.audit.filter(a=>a.user==='سارة'&&a.action!=='audit deleted').length")===0,"all 'سارة' entries deleted");
ok(E("S.audit.some(a=>a.user==='علي')"),"other users' entries kept");
ok(E("S.audit.filter(a=>a.action==='audit deleted').length")>=2,"each deletion leaves a record");
// cancel
fill();answer=false;const c0=E("S.audit.length");w.audDelShown();ok(E("S.audit.length")===c0,"cancel keeps everything");
// delete all (no filter) → second confirmation
answer=true;confirms=[];E("_af.u='';render()");w.audDelShown();ok(confirms.length===2,"deleting the whole log asks twice");
ok(E("S.audit.length")===1&&E("S.audit[0].action")==="audit deleted","only the deletion record remains");
// non-admin: no buttons, no effect
fill();E("me=S.users.find(u=>u.id==='u3');render()");
ok(E("can('reset')")===false&&w.document.querySelectorAll("#view button.bad").length===0,"ops has no delete buttons");
const c1=E("S.audit.length");w.audDel(0);w.audDelShown();ok(E("S.audit.length")===c1,"delete calls are ignored for non-admin");
console.log(bad?"FAILED "+bad:"ALL PASSED");process.exit(bad?1:0);
