// المرحلة 4: زر المظهر اليدوي (تلقائي / داكن / فاتح). node tests/phase4.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const html=fs.readFileSync(process.argv[2],"utf8");
const mk=ls=>new JSDOM(html,{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};if(ls)for(const k in ls)w.localStorage.setItem(k,ls[k])}}).window;
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const A=w=>w.document.documentElement.getAttribute("data-theme");
// 1) الافتراضي: لا سمة، والزر موجود في شاشة الدخول
let w=mk(),$=s=>w.document.querySelector(s),E=c=>w.eval(c);
ok(A(w)===null,"default: no data-theme (follows the OS)");
ok(!!$(".themebtn"),"theme button is on the login screen");
// 2) الدوران: تلقائي -> داكن -> فاتح -> تلقائي، مع الحفظ والتنظيف
E("cycleTheme()");ok(A(w)==="dark"&&w.localStorage.getItem("ls_theme")==="dark","1st click: dark, saved");
E("cycleTheme()");ok(A(w)==="light"&&w.localStorage.getItem("ls_theme")==="light","2nd click: light, saved");
E("cycleTheme()");ok(A(w)===null&&w.localStorage.getItem("ls_theme")===null,"3rd click: back to auto, key removed");
// 3) قيمة تالفة في التخزين تُتجاهل
w=mk({ls_theme:"purple"});ok(A(w)===null&&w.eval("theme")==="","garbage stored value is ignored");
// 4) الحفظ يُطبَّق عند التحميل
w=mk({ls_theme:"dark"});ok(A(w)==="dark","stored dark is applied on load");
// 5) theme-color يتبع الاختيار اليدوي
const mc=()=>[...w.document.querySelectorAll('meta[name="theme-color"]')].map(m=>m.getAttribute("content"));
ok(mc().join()==="#2a2470,#2a2470","forced dark: both theme-color metas dark");
w.eval("setTheme('light')");ok(mc().join()==="#3f33b0,#3f33b0","forced light: both metas light");
w.eval("setTheme('')");ok(mc().join()==="#3f33b0,#2a2470","auto: metas back to the per-scheme defaults");
// 6) الزر في الهيدر بعد الدخول، وتغيير المظهر لا يفقد الجلسة ولا اللغة
w=mk({ls_theme:"dark"});$=s=>w.document.querySelector(s);E=c=>w.eval(c);
w.eval("window.printHTML=function(){};window.printA4=function(){}");
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
ok(!!$("header .themebtn"),"theme button is in the header after login");
const nav=$("nav").children.length;$("header .themebtn").click();
ok(A(w)==="light"&&$("header")&&$("nav").children.length===nav,"toggling keeps the session and the screen");
E("setLang('en')");ok(/Theme: light/.test($("header .themebtn").getAttribute("title")),"label follows the language (en)");
E("setLang('ar')");ok(/المظهر: فاتح/.test($("header .themebtn").getAttribute("title")),"label follows the language (ar)");
// 7) أكواد CSS: نسخة الإجبار موجودة وتغطي نفس عدد قواعد النسخة التلقائية
const css=fs.readFileSync(__dirname+"/../src/styles.css","utf8");
const nAuto=(css.match(/:root:not\(\[data-theme="light"\]\)[^{,]*[{,]/g)||[]).length,nForce=(css.match(/:root\[data-theme="dark"\][^{,]*[{,]/g)||[]).length;
ok(nForce>=nAuto,"every OS-dark selector has a forced-dark twin ("+nForce+" >= "+nAuto+")");
process.exit(bad?1:0);
