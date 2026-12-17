// الخطوة 5ب: أجهزة الكاشير والمشرف لا تنزل بيانات الرواتب؛ يجب ألا تنكسر أي شاشة بغيابها. node tests/phase5b.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const html=fs.readFileSync(process.argv[2],"utf8");
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(uid,pin,role,wipeKeys){
 const errs=[];
 const dom=new JSDOM(html,{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};w.addEventListener("error",e=>errs.push(String(e.message||e.error)))}});
 const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);
 w.eval("window.printHTML=function(){};window.printA4=function(){}");
 $("#lu").value=uid;$("#lp").value=pin;w.doLogin();
 await sleep(50);
 // نحاكي جهازًا لم يستلم هذه المجموعات من السيرفر
 wipeKeys.forEach(k=>E("(function(){const o=S."+k+";S."+k+"=Array.isArray(o)?[]:{}})()"));
 E("render()");
 const labels=[...w.document.querySelectorAll("nav button")].map(b=>b.textContent.trim());
 ok(labels.length>2,role+": nav has "+labels.length+" views");
 const n=w.document.querySelectorAll("nav button").length;
 for(let i=0;i<n;i++){
  const b=w.document.querySelectorAll("nav button")[i];b.click();await sleep(20);
  ok(!!$("#view")&&$("#view").innerHTML.length>20,role+": view '"+b.textContent.trim()+"' renders");
 }
 // التقارير بكل تبويباتها المتاحة
 if(E("can('reports')||can('report')")){
  const tabs=E("typeof R!=='undefined'&&R.tabs?R.tabs:null");
 }
 ok(errs.length===0,role+": no script errors with HR data absent"+(errs.length?" → "+errs.join(" | "):""));
 return {w,E};
}
(async()=>{
 await run("u1","1111","cashier",["employees","penalties","advances","bonuses","payrolls","evals"]);
 await run("u2","2222","supervisor",["bonuses","payrolls","evals"]);
 process.exit(bad?1:0);
})();
