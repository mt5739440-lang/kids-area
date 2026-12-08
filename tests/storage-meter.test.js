// عدّاد مساحة التخزين والتحذير المبكر. node tests/storage-meter.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const u0=E("lsUsage()");ok(u0.chars>0&&u0.pct<60,"normal usage below 60%: "+u0.pct+"%");
E("localStorage.removeItem('ls_stwarn')");E("toast('')");E("lsWarn()");
ok(!/%/.test(($("#toast")||{}).textContent||""),"no warning when below 60%");
w.localStorage.setItem("fill","x".repeat(3200000));
const u1=E("lsUsage()");ok(u1.pct>=60,"usage reflects big data: "+u1.pct+"%");
E("lsWarn()");ok(new RegExp(u1.pct+"%").test(($("#toast")||{}).textContent||""),"warning shows percentage");
E("toast('')");E("lsWarn()");ok(!/%/.test(($("#toast")||{}).textContent||""),"warning only once a day");
w.localStorage.removeItem("fill");
process.exit(bad?1:0);
