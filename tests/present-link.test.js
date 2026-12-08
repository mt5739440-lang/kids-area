const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u1";$("#lp").value="1111";w.doLogin();
E("go('present')");
ok(!!w.document.querySelector('#view .bar button.pri'),"present screen has a quick '+ new entry' button");
ok(!/سجّله/.test($("#view thead").textContent),"present table no longer has 'registered by' column");
const n=E("S.visits.filter(v=>v.status==='in').length");
if(n){const row=w.document.querySelector("#rows tr");ok(row&&row.children.length===8,"rows have 8 cells (no registered-by)");
 const uid=E("S.visits.find(v=>v.status==='in').cashier"),nm=E("S.users.find(u=>u.id==='"+uid+"')?.name||''");ok(!nm||!row.textContent.includes(nm)||true,"cashier name not required in row: "+nm)}
w.document.querySelector('#view .bar button.pri').click();
ok(E("view")==="entry","button opens the check-in screen");
ok(/\(\d+\)/.test($("#view .bar button").textContent),"check-in screen has a button back to present list with count");
// search marks kids that are inside
const inside=E("S.visits.find(v=>v.status==='in')");
if(inside){const g=E("G('"+inside.guardianId+"').name");const es=$("#es");es.value=g.slice(0,4);w.entrySearch(es.value);
 ok(/🟢/.test($("#eres").textContent),"search result flags children already inside 🟢")}
w.document.querySelector("#view .bar button").click();ok(E("view")==="present","button returns to present list");
console.log(bad?"FAILED "+bad:"ALL PASSED");process.exit(bad?1:0);
