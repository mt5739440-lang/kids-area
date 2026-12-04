const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("for(let i=0;i<70;i++)S.guardians.push({id:'gp'+i,name:'ولي '+String(1000+i),phone:'0100000'+String(1000+i),morePhones:[]})");
const base=E("S.guardians.length");
E("PG.gd=0;go('guardians')");
const cards=()=>w.document.querySelectorAll("#grows > .card").length,btns=()=>[...w.document.querySelectorAll("#grows .pager button")].map(b=>b.textContent.trim());
ok(cards()===30,"30 guardians on page 1 (of "+base+")");
ok(btns().includes("1")&&btns().includes("2")&&btns().includes("3"),"pager present: "+btns().join(" "));
ok(new RegExp("1–30 / "+base).test($("#grows").textContent),"range label");
[...w.document.querySelectorAll("#grows .pager button")].find(b=>b.textContent.trim()==="2").click();
ok(E("PG.gd")===1&&cards()===30,"page 2 shows next 30");
w.gdGo(E("Math.ceil(S.guardians.length/30)-1"));ok(cards()===base-30*(Math.ceil(base/30)-1),"last page has the remainder");
// search keeps working and returns to page 1
w.gdGo(2);$("#gq").value="1069";$("#gq").dispatchEvent(new w.Event("input"));
ok(E("PG.gd")===0&&cards()>=1&&cards()<30&&!$("#grows .pager"),"search resets to page 1, no pager when under 30");
// editing/re-render keeps a valid page
$("#gq").value="";w.gdGo(1);E("render()");ok(E("PG.gd")===1&&cards()===30,"re-render keeps the page");
process.exit(bad?1:0);
